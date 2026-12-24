import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import type { AIMessage } from "@langchain/core/messages";
import type { LLMResult } from "@langchain/core/outputs";
import { ChatGoogle } from "@langchain/google/node";
import { ChatOpenAI } from "@langchain/openai";
import type { z } from "zod";

import { geminiResponseSchema } from "./gemini-schema";
import {
  AGENT_MODEL_CONFIG,
  modelName,
  openRouterModelName,
  type AgentRole,
  type ModelTier,
} from "./models";

/** Нет ключа Gemini или он не подходит — понятная ошибка вместо падения в глубине SDK. */
export class AiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigError";
  }
}

/** Ответ модели не прошёл Zod-схему. */
export class AiOutputError extends Error {
  constructor(
    message: string,
    readonly problems: string[],
  ) {
    super(message);
    this.name = "AiOutputError";
  }
}

/**
 * Чат-модель Gemini для роли агента. Только сервер: ключ GOOGLE_API_KEY никогда
 * не попадает в браузер (модуль помечен server-only).
 */
export function getChatModel(
  role: AgentRole,
  env: Record<string, string | undefined> = process.env,
  { tier, maxRetries = 2 }: { tier?: ModelTier; maxRetries?: number } = {},
) {
  const apiKey = env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    throw new AiConfigError("GOOGLE_API_KEY is not set (.env.local)");
  }
  const config = AGENT_MODEL_CONFIG[role];
  return new ChatGoogle({
    model: modelName(tier ?? config.tier, env),
    apiKey,
    reasoningEffort: config.reasoningEffort,
    temperature: config.temperature,
    maxRetries,
  });
}

// ---------- Запасные модели ----------

/** Сколько ждать ответа, прежде чем перейти к запасной модели (planner обычно 45–90 с). */
const FALLBACK_TIMEOUT_MS = 100_000;

type Env = Record<string, string | undefined>;
type JsonSchema = ReturnType<typeof geminiResponseSchema>;
type Invokable = {
  invoke: (
    input: AgentMessage[],
    options: { signal?: AbortSignal; callbacks: typeof tokenCallbacks },
  ) => Promise<unknown>;
};
type Candidate = { id: string; create: (maxRetries: number) => Invokable };

/** Модели роли по порядку: своя → быстрая Gemini → OpenRouter (если есть ключ). */
function candidates(role: AgentRole, schema: JsonSchema, env: Env): Candidate[] {
  const own = AGENT_MODEL_CONFIG[role].tier;
  const tiers: ModelTier[] = own === "smart" ? ["smart", "fast"] : [own];
  // jsonSchema — родной responseSchema Gemini и structured outputs у OpenRouter.
  const options = { name: role, method: "jsonSchema" as const };
  const list: Candidate[] = tiers.map((tier) => ({
    id: modelName(tier, env),
    create: (maxRetries) =>
      getChatModel(role, env, { tier, maxRetries }).withStructuredOutput(schema, options),
  }));

  const apiKey = env.OPENROUTER_API_KEY?.trim();
  if (apiKey) {
    const model = openRouterModelName(env);
    list.push({
      id: `openrouter:${model}`,
      create: (maxRetries) =>
        new ChatOpenAI({
          model,
          apiKey,
          temperature: AGENT_MODEL_CONFIG[role].temperature,
          maxRetries,
          configuration: { baseURL: "https://openrouter.ai/api/v1" },
          // Только поставщики с поддержкой схемы ответа и без сбора данных запросов.
          modelKwargs: { provider: { require_parameters: true, data_collection: "deny" } },
        }).withStructuredOutput(schema, options),
    });
  }
  return list;
}

/**
 * Gemini перегружен или кончился лимит запросов ключа (429, 503, «quota», «high demand»).
 * Это не ошибка сайта: через минуту обычно проходит. Ищем и во вложенных cause.
 */
export function isAiBusyError(error: unknown): boolean {
  for (let e = error, depth = 0; e && depth < 5; depth++) {
    if (typeof e !== "object") break;
    const { statusCode, status, message, cause } = e as {
      statusCode?: unknown;
      status?: unknown;
      message?: unknown;
      cause?: unknown;
    };
    if ([429, 503].includes(Number(statusCode ?? status))) return true;
    if (
      typeof message === "string" &&
      /quota|high demand|resource.?exhausted|overloaded/i.test(message)
    )
      return true;
    e = cause;
  }
  return false;
}

// ---------- Счётчик запросов к Gemini ----------

/** Сколько запросов к Gemini сделал каждый агент (роль → число). */
export type AiUsage = Partial<Record<AgentRole, number>>;

/** Токены, которые модель реально потратила (из ответа Gemini): вход и выход. */
export type AiTokens = { input: number; output: number };

const usageStorage = new AsyncLocalStorage<{
  usage: AiUsage;
  onChange?: (usage: AiUsage) => void;
  tokens?: AiTokens;
  /** Модели, не ответившие в этой генерации или правке, — повторно их не ждём. */
  unavailable: Set<string>;
}>();

/**
 * Считает запросы к Gemini внутри fn (одна генерация или одна правка): каждый вызов
 * модели, включая повторные попытки после ошибок в ответе. Автоматические повторы
 * самого SDK при перегрузке (429/503) не считаются — Google их не засчитывает в лимит.
 */
export function withAiUsage<T>(
  usage: AiUsage,
  onChange: ((usage: AiUsage) => void) | undefined,
  fn: () => Promise<T>,
  tokens?: AiTokens,
): Promise<T> {
  return usageStorage.run({ usage, onChange, tokens, unavailable: new Set() }, fn);
}

/** Прибавляет токены ответа модели к счётчику текущей генерации или правки (если он есть). */
export function recordAiTokens(input: number, output: number) {
  const tokens = usageStorage.getStore()?.tokens;
  if (!tokens) return;
  tokens.input += input;
  tokens.output += output;
}

/** Обработчик LangChain: после каждого ответа модели берёт usage_metadata (токены). */
const tokenCallbacks = [
  {
    handleLLMEnd(output: LLMResult) {
      for (const batch of output.generations) {
        for (const g of batch) {
          const u = (g as { message?: AIMessage }).message?.usage_metadata;
          if (u) recordAiTokens(u.input_tokens ?? 0, u.output_tokens ?? 0);
        }
      }
    },
  },
];

export function totalAiRequests(usage: AiUsage): number {
  return Object.values(usage).reduce((sum, n) => sum + (n ?? 0), 0);
}

/** Отметить запрос к Gemini (вызывается перед каждым вызовом модели; экспорт — для тестов). */
export function recordAiRequest(role: AgentRole) {
  const store = usageStorage.getStore();
  if (!store) return;
  store.usage[role] = (store.usage[role] ?? 0) + 1;
  store.onChange?.({ ...store.usage });
}

export type AgentMessage = ["system" | "human" | "ai", string];

/**
 * Вызов агента со structured output и повторными попытками (SPEC §3.1):
 *  1. модель отвечает JSON по Zod-схеме;
 *  2. ответ ещё раз проверяется той же схемой и функцией validate (правила,
 *     которые схема не выражает: уникальность id, контраст цветов…);
 *  3. если есть ошибки — модель получает свой ответ и список проблем и исправляет его.
 * После maxAttempts неудачных попыток — AiOutputError.
 *
 * Если модель перегружена или не отвечает fallbackTimeoutMs, тот же запрос уходит
 * следующей из candidates() — пользователь получает результат, а не отказ.
 */
export async function invokeAgent<T>({
  role,
  schema,
  messages,
  validate,
  maxAttempts = 3,
  signal,
  env = process.env,
  fallbackTimeoutMs = FALLBACK_TIMEOUT_MS,
}: {
  role: AgentRole;
  schema: z.ZodType<T>;
  messages: AgentMessage[];
  validate?: (data: T) => string[];
  maxAttempts?: number;
  signal?: AbortSignal;
  env?: Env;
  fallbackTimeoutMs?: number;
}): Promise<T> {
  // Схема упрощена (без лимитов длины), иначе большие схемы Gemini отклоняет;
  // лимиты проверяет Zod ниже.
  const all = candidates(role, geminiResponseSchema(schema), env);
  const unavailable = usageStorage.getStore()?.unavailable ?? new Set<string>();
  const alive = all.filter((c) => !unavailable.has(c.id));
  const queue = alive.length > 0 ? alive : all.slice(-1);
  let index = 0;
  const open = () => queue[index]!.create(index < queue.length - 1 ? 1 : 2);
  let model = open();
  let firstFailure: unknown;
  const history: AgentMessage[] = [...messages];
  let problems: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let raw: unknown;
    recordAiRequest(role);
    const hasNext = index < queue.length - 1;
    const limit = hasNext ? AbortSignal.timeout(fallbackTimeoutMs) : undefined;
    const attemptSignal = limit && signal ? AbortSignal.any([signal, limit]) : (limit ?? signal);
    try {
      raw = await model.invoke(history, { signal: attemptSignal, callbacks: tokenCallbacks });
    } catch (error) {
      // Повторяем только «модель вернула не тот JSON»; сеть и квоты повторяет сам клиент.
      if (!isOutputParsingError(error)) {
        if (signal?.aborted) throw error;
        // Своя модель отдаёт очередь запасной только при перегрузке или молчании;
        // запасная — при любой ошибке (нет баланса, модель снята и т. п.).
        const switchable = index > 0 || limit?.aborted || isAiBusyError(error);
        firstFailure ??= error;
        if (hasNext && switchable) {
          console.warn(
            `${role}: ${queue[index]!.id} unavailable, switching to fallback:`,
            errorMessage(error),
          );
          unavailable.add(queue[index]!.id);
          index++;
          model = open();
          attempt--; // смена модели не тратит попытку
          continue;
        }
        if (index > 0) console.error(`${role}: fallback failed`, error);
        // Наружу — первая причина: по ней пользователь увидит «AI занят».
        throw index > 0 ? firstFailure : error;
      }
      problems = [`The answer was not valid JSON for the schema: ${errorMessage(error)}`];
      history.push(["human", retryPrompt(problems)]);
      continue;
    }

    const parsed = schema.safeParse(raw);
    problems = parsed.success ? (validate?.(parsed.data) ?? []) : formatIssues(parsed.error.issues);
    if (parsed.success && problems.length === 0) return parsed.data;

    history.push(["ai", JSON.stringify(raw)], ["human", retryPrompt(problems)]);
  }

  throw new AiOutputError(`${role}: no valid answer after ${maxAttempts} attempts`, problems);
}

function retryPrompt(problems: string[]) {
  return [
    "Your previous answer has these problems:",
    ...problems.map((p) => `- ${p}`),
    "Fix them and return the complete corrected answer. Keep everything else unchanged.",
  ].join("\n");
}

function formatIssues(issues: z.core.$ZodIssue[]) {
  return issues
    .slice(0, 20)
    .map((i) => `${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`);
}

function isOutputParsingError(error: unknown) {
  return (
    error instanceof SyntaxError ||
    (error instanceof Error &&
      /OutputParser|MalformedOutput/i.test(`${error.name} ${error.constructor.name}`))
  );
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 300) : String(error);
}
