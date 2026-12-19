import type { ChatMessage } from "@/lib/db/queries/chat";

export type { ChatMessage } from "@/lib/db/queries/chat";

/** Шаги обработки сообщения — для статуса «печатает…» в чате. */
export const CHAT_STEPS = ["router", "editor", "reviewer"] as const;
export type ChatStep = (typeof CHAT_STEPS)[number];

/** События потока /api/chat (SSE). */
export type ChatEvent =
  | { type: "started"; userMessage: ChatMessage }
  | { type: "step"; step: ChatStep }
  | {
      type: "reply";
      message: ChatMessage;
      /** Только для сохранённой правки. */
      edit?: { versionId: string; versionNumber: number; changedSectionIds: string[] };
      usage: { used: number; limit: number };
    }
  | { type: "error"; code: "aiUnavailable" | "aiBusy" | "timeout" | "internal" };

/** Ошибки до старта (JSON-ответ /api/chat) и во время обработки. */
export const CHAT_ERRORS = [
  "unauthorized",
  "invalid",
  "notFound",
  "noSite",
  "rateLimited",
  "aiRequired",
  "aiUnavailable",
  "aiBusy",
  "timeout",
  "internal",
  "network",
] as const;
export type ChatError = (typeof CHAT_ERRORS)[number];

export function toChatError(code: unknown): ChatError {
  return CHAT_ERRORS.includes(code as ChatError) ? (code as ChatError) : "internal";
}

/** Длина сообщения пользователя. */
export const CHAT_MESSAGE_MAX = 2000;
/** Сколько сообщений в минуту можно отправить. */
export const CHAT_MESSAGES_PER_MINUTE = 10;
