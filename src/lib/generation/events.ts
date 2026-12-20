/**
 * События генерации (SSE) — общие для сервера и браузера.
 * Тексты для людей — в переводах интерфейса (Workspace.generation.*), здесь только коды.
 */
export const GENERATION_STEPS = ["planner", "designer", "builder", "reviewer"] as const;
export type GenerationStep = (typeof GENERATION_STEPS)[number];

/** Запросы к Gemini за генерацию по шагам (шаг = агент). */
export type AiRequests = Partial<Record<GenerationStep, number>>;

export function totalRequests(requests: AiRequests | null | undefined): number {
  return Object.values(requests ?? {}).reduce((sum, n) => sum + (n ?? 0), 0);
}

export type GenerationEvent =
  | { type: "started"; generationId: string }
  | { type: "step"; step: GenerationStep; status: "started" | "done"; fixRound?: number }
  /** Счётчик запросов к Gemini изменился (приходит перед каждым запросом). */
  | { type: "usage"; requests: AiRequests }
  | { type: "done"; versionId: string; versionNumber: number; requests: AiRequests }
  | {
      type: "error";
      code: "failed" | "timeout" | "aiUnavailable" | "aiBusy" | "internal";
      requests: AiRequests;
    };

/** Ошибки до старта (JSON-ответ /api/generate) и во время генерации. */
export const GENERATION_ERRORS = [
  "unauthorized",
  "invalid",
  "notFound",
  "noCredits",
  "busy",
  "rateLimited",
  "aiUnavailable",
  "aiBusy",
  "failed",
  "timeout",
  "internal",
  "network",
] as const;
export type GenerationError = (typeof GENERATION_ERRORS)[number];

export function toGenerationError(code: unknown): GenerationError {
  return GENERATION_ERRORS.includes(code as GenerationError)
    ? (code as GenerationError)
    : "internal";
}

/**
 * Разбор потока text/event-stream: кусок текста → готовые события + незаконченный хвост.
 * Сеть может разрезать событие где угодно, поэтому хвост переносится в следующий вызов.
 */
export function parseSseChunk<E = GenerationEvent>(buffer: string): { events: E[]; rest: string } {
  const parts = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = parts.pop() ?? "";
  const events: E[] = [];
  for (const part of parts) {
    const data = part
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    try {
      events.push(JSON.parse(data) as E);
    } catch {
      // повреждённое событие пропускаем
    }
  }
  return { events, rest };
}
