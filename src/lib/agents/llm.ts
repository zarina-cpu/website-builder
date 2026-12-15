import "server-only";

import { ChatGoogle } from "@langchain/google/node";
import type { BaseLanguageModelInput } from "@langchain/core/language_models/base";
import type { z } from "zod";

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
    readonly issues: z.core.$ZodIssue[],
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
 * Вызов агента со structured output: модель отвечает JSON по Zod-схеме, а мы
 * ещё раз проверяем ответ той же схемой (ответам AI не доверяем на слово).
 */
export async function invokeStructured<S extends z.ZodType<Record<string, unknown>>>(
  role: AgentRole,
  schema: S,
  input: BaseLanguageModelInput,
  options: { signal?: AbortSignal; env?: Record<string, string | undefined> } = {},
): Promise<z.infer<S>> {
  const model = getChatModel(role, options.env).withStructuredOutput(schema, { name: role });
  const raw = await model.invoke(input, { signal: options.signal });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AiOutputError(`${role}: response does not match the schema`, parsed.error.issues);
  }
  return parsed.data;
}
