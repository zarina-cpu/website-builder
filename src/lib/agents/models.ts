import DEFAULT_MODELS from "./models.json";

/**
 * Модели Gemini — в одном месте. Названия по умолчанию — models.json (его же читает
 * scripts/check-ai.mjs); без правки кода их можно заменить переменными окружения
 * GEMINI_MODEL_SMART / GEMINI_MODEL_FAST (например, если Google выведет модель из работы).
 *
 * Проверено по https://aistudio.google.com/docs/models (декабрь 2026):
 *  - smart: gemini-4-hydrogen — основная модель общего назначения;
 *  - fast: gemini-3.5-flash-lite — самая быстрая и дешёвая.
 */
export type ModelTier = keyof typeof DEFAULT_MODELS;

/** Роли агентов (CLAUDE.md → «AI-агенты») и чата правок. */
export const AGENT_ROLES = [
  "planner",
  "designer",
  "builder",
  "reviewer",
  "router",
  "editor",
] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

type ReasoningEffort = "minimal" | "low" | "medium" | "high";

/** Какая модель и сколько «размышлений» нужно каждой роли. */
export const AGENT_MODEL_CONFIG: Record<
  AgentRole,
  { tier: ModelTier; reasoningEffort: ReasoningEffort; temperature?: number }
> = {
  // Структура и тексты сайта — самая сильная модель. medium думал до 5 минут и не
  // укладывался в лимит функции Vercel (300 с); low — 45–90 с при том же качестве.
  planner: { tier: "smart", reasoningEffort: "low" },
  // Палитра и шрифты — творческая задача, но небольшая.
  designer: { tier: "smart", reasoningEffort: "low" },
  // Сборка JSON по схеме — точность важнее скорости.
  builder: { tier: "smart", reasoningEffort: "low" },
  // Проверка и мелкие исправления — быстрая модель.
  reviewer: { tier: "fast", reasoningEffort: "low" },
  // Чат: понять, чего хочет пользователь (правка, вопрос, выгрузка) — быстро.
  router: { tier: "fast", reasoningEffort: "minimal" },
  // Правки через чат (JSON Patch).
  editor: { tier: "smart", reasoningEffort: "low" },
};

const ENV_OVERRIDE: Record<ModelTier, string> = {
  smart: "GEMINI_MODEL_SMART",
  fast: "GEMINI_MODEL_FAST",
};

/**
 * Запасная модель другого поставщика (через openrouter.ai) — если Gemini недоступен.
 * Работает только при заданном OPENROUTER_API_KEY; модель меняется OPENROUTER_MODEL.
 */
export const OPENROUTER_DEFAULT_MODEL = "qwen/qwen3.8-flash";

export function openRouterModelName(env: Record<string, string | undefined> = process.env) {
  return env.OPENROUTER_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL;
}

/** Название модели уровня tier с учётом переопределения из окружения. */
export function modelName(
  tier: ModelTier,
  env: Record<string, string | undefined> = process.env,
): string {
  const override = env[ENV_OVERRIDE[tier]]?.trim();
  return override || DEFAULT_MODELS[tier];
}
