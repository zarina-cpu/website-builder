import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import type { AIMessage } from "@langchain/core/messages";
import type { LLMResult } from "@langchain/core/outputs";
import { ChatGoogle } from "@langchain/google/node";
import type { z } from "zod";

import { geminiResponseSchema } from "./gemini-schema";
import { AGENT_MODEL_CONFIG, modelName, type AgentRole } from "./models";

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
) {
  const apiKey = env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    throw new AiConfigError("GOOGLE_API_KEY is not set (.env.local)");
  }
  const config = AGENT_MODEL_CONFIG[role];
  return new ChatGoogle({
    model: modelName(config.tier, env),
    apiKey,
    reasoningEffort: config.reasoningEffort,
    temperature: config.temperature,
    maxRetries: 2,
  });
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
  return usageStorage.run({ usage, onChange, tokens }, fn);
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
 */
export async function invokeAgent<T>({
  role,
  schema,
  messages,
  validate,
  maxAttempts = 3,
  signal,
  env,
}: {
  role: AgentRole;
  schema: z.ZodType<T>;
  messages: AgentMessage[];
  validate?: (data: T) => string[];
  maxAttempts?: number;
  signal?: AbortSignal;
  env?: Record<string, string | undefined>;
}): Promise<T> {
  const model = getChatModel(role, env).withStructuredOutput(
    // jsonSchema — родной responseSchema Gemini. Схема упрощена (без лимитов длины),
    // иначе большие схемы Gemini отклоняет; лимиты проверяет Zod ниже.
    geminiResponseSchema(schema),
    { name: role, method: "jsonSchema" },
  );
  const history: AgentMessage[] = [...messages];
  let problems: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let raw: unknown;
    recordAiRequest(role);
    try {
      raw = await model.invoke(history, { signal, callbacks: tokenCallbacks });
    } catch (error) {
      // Повторяем только «модель вернула не тот JSON»; сеть и квоты повторяет сам клиент.
      if (!isOutputParsingError(error)) throw error;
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
