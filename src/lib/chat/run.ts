import { AiConfigError, isAiBusyError } from "@/lib/agents/llm";
import type { createEditGraph, EditInput, EditStateType } from "@/lib/agents/edit/graph";
import type { SaveChatEditResult } from "@/lib/db/queries/edits";
import type { SiteLocale } from "@/lib/site-schema";

import type { ChatEvent, ChatMessage } from "./events";

/** Тексты ассистента, которые пишет не модель (лимит, отказ, «скоро»). */
export type ChatTextKey =
  "limit" | "rejected" | "conflict" | "githubConfirm" | "regenerate" | "emptyAnswer";

export type ChatStore = {
  usage: () => Promise<{ used: number; limit: number }>;
  saveEdit: (edit: {
    site: NonNullable<EditStateType["candidate"]>["site"];
    patch: unknown;
    changedSectionIds: string[];
    summary: string;
  }) => Promise<SaveChatEditResult>;
  reply: (message: {
    content: string;
    action: NonNullable<ChatMessage["action"]>;
    resultVersionId?: string;
  }) => Promise<ChatMessage>;
  /** Текст на языке пользователя. */
  text: (locale: SiteLocale, key: ChatTextKey, values?: Record<string, number>) => Promise<string>;
};

/**
 * Обрабатывает одно сообщение чата: граф правок → сохранение версии → ответ ассистента.
 * Дневной лимит проверяет сам граф сразу после router — до дорогих вызовов Editor.
 * Никогда не бросает исключений: итог — событие reply или error.
 */
export async function runChatTurn({
  graph,
  input,
  uiLocale,
  store,
  emit,
  signal,
}: {
  graph: ReturnType<typeof createEditGraph>;
  input: EditInput;
  uiLocale: SiteLocale;
  store: ChatStore;
  emit: (event: ChatEvent) => void;
  signal?: AbortSignal;
}): Promise<ChatEvent> {
  const finish = (event: ChatEvent) => {
    emit(event);
    return event;
  };
  let state: Partial<EditStateType> = {};
  let usage = { used: 0, limit: 0 };
  const locale = () => state.route?.replyLocale ?? uiLocale;
  const reply = async (
    content: string,
    action: NonNullable<ChatMessage["action"]>,
    edit?: Extract<ChatEvent, { type: "reply" }>["edit"],
  ) => {
    const message = await store.reply({ content, action, resultVersionId: edit?.versionId });
    return finish({ type: "reply", message, usage, ...(edit ? { edit } : {}) });
  };

  try {
    emit({ type: "step", step: "router" });
    usage = await store.usage();
    const stream = await graph.stream(
      { input: { ...input, editsLeft: Math.max(0, usage.limit - usage.used) } },
      { streamMode: "updates", signal },
    );

    for await (const update of stream) {
      for (const [node, patch] of Object.entries(update)) {
        state = { ...state, ...(patch as Partial<EditStateType>) };
        if (node === "router" && state.route?.intent === "edit" && state.status !== "limited") {
          emit({ type: "step", step: "editor" });
        } else if (node === "editor") {
          emit({ type: "step", step: state.candidate ? "reviewer" : "editor" });
        } else if (node === "reviewer" && !state.candidate) {
          emit({ type: "step", step: "editor" });
        }
      }
    }

    switch (state.status) {
      case "limited":
        return reply(await store.text(locale(), "limit", { limit: usage.limit }), "rejected");
      case "edited": {
        const candidate = state.candidate!;
        if (state.warnings?.length) console.warn("Chat edit saved with warnings", state.warnings);
        const saved = await store.saveEdit({
          site: candidate.site,
          patch: candidate.patch,
          changedSectionIds: candidate.changedSectionIds,
          summary: candidate.summary,
        });
        if (!saved.ok) {
          const key = saved.error === "limit" ? "limit" : "conflict";
          return reply(await store.text(locale(), key, { limit: usage.limit }), "rejected");
        }
        usage = { ...usage, used: usage.used + 1 };
        return reply(candidate.summary, "edit", {
          versionId: saved.versionId,
          versionNumber: saved.versionNumber,
          changedSectionIds: candidate.changedSectionIds,
        });
      }
      case "answered":
        return reply(state.reply?.trim() || (await store.text(locale(), "emptyAnswer")), "answer");
      case "github_export":
        return reply(await store.text(locale(), "githubConfirm"), "github_export");
      case "regenerate":
        return reply(await store.text(locale(), "regenerate"), "answer");
      default:
        console.warn("Chat edit rejected", state.problems);
        return reply(await store.text(locale(), "rejected"), "rejected");
    }
  } catch (error) {
    const code: Extract<ChatEvent, { type: "error" }>["code"] =
      error instanceof AiConfigError
        ? "aiUnavailable"
        : isAiBusyError(error)
          ? "aiBusy"
          : signal?.aborted
            ? "timeout"
            : "internal";
    console.error("Chat error", code, error);
    return finish({ type: "error", code });
  }
}
