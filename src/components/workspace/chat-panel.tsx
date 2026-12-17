"use client";

import { ArrowUp, Bot, Check, Loader2, Sparkles, Undo2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { undoEditAction } from "@/app/[locale]/dashboard/workspace/[projectId]/actions";
import {
  GitHubExportButton,
  type GitHubExportTarget,
} from "@/components/integrations/github-export";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import {
  CHAT_MESSAGE_MAX,
  toChatError,
  type ChatError,
  type ChatEvent,
  type ChatMessage,
  type ChatStep,
} from "@/lib/chat/events";
import { parseSseChunk } from "@/lib/generation/events";
import { cn } from "@/lib/utils";

export type EditApplied = { versionId: string; changedSectionIds: string[] };

const SUGGESTIONS = ["warmer", "shorter", "pricing"] as const;

/**
 * AI-чат рабочей области: история сообщений, отправка, статус обработки по шагам
 * (поток SSE из /api/chat), остаток правок на сегодня. Сохранённая правка →
 * onEdited (подсветка секций) + router.refresh() (превью на новой версии).
 */
export function ChatPanel({
  projectId,
  currentVersionId,
  initialMessages,
  initialUsage,
  hasSite,
  github,
  onEdited,
  className,
}: {
  projectId: string;
  /** Текущая версия сайта: «Отменить» есть только у правки, которая её создала. */
  currentVersionId: string | null;
  initialMessages: ChatMessage[];
  initialUsage: { used: number; limit: number };
  hasSite: boolean;
  /** Выгрузка в GitHub по команде в чате — кнопка с подтверждением под ответом. */
  github: GitHubExportTarget;
  onEdited: (edit: EditApplied) => void;
  className?: string;
}) {
  const t = useTranslations("Workspace.chat");
  const uiLocale = useLocale();
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [usage, setUsage] = useState(initialUsage);
  const [draft, setDraft] = useState("");
  const [step, setStep] = useState<ChatStep | null>(null);
  const [error, setError] = useState<ChatError | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const busy = step !== null;
  const [undoing, startUndo] = useTransition();

  function undo(versionId: string) {
    startUndo(async () => {
      const result = await undoEditAction(projectId, versionId);
      if (!result.ok) {
        toast.error(t(`undoErrors.${result.error}`));
        return;
      }
      toast.success(t("undone"));
      onEdited(result.data);
    });
  }

  // Новые сообщения и статус — прокручиваем вниз.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [messages.length, step, error]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleEvent = useCallback(
    (event: ChatEvent, tempId: string) => {
      switch (event.type) {
        case "started":
          setMessages((list) => list.map((m) => (m.id === tempId ? event.userMessage : m)));
          break;
        case "step":
          setStep(event.step);
          break;
        case "reply":
          setMessages((list) => [...list, event.message]);
          setUsage(event.usage);
          setStep(null);
          if (event.edit) {
            onEdited(event.edit);
            router.refresh();
          }
          break;
        case "error":
          setStep(null);
          setError(toChatError(event.code));
          break;
      }
    },
    [onEdited, router],
  );

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy || !hasSite) return;
      setError(null);
      setDraft("");
      const tempId = `temp-${Date.now()}`;
      setMessages((list) => [
        ...list,
        {
          id: tempId,
          role: "user",
          content: message,
          action: null,
          resultVersionId: null,
          createdAt: new Date().toISOString(),
        },
      ]);
      setStep("router");

      const controller = new AbortController();
      abortRef.current = controller;
      const fail = (code: ChatError) => {
        setStep(null);
        setError(code);
      };

      let response: Response;
      try {
        response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId, message, locale: uiLocale }),
          signal: controller.signal,
        });
      } catch {
        if (!controller.signal.aborted) fail("network");
        return;
      }

      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
        // Сообщение не сохранено — возвращаем текст в поле ввода.
        setMessages((list) => list.filter((m) => m.id !== tempId));
        setDraft(message);
        fail(toChatError(body?.error));
        return;
      }

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finished = false;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const parsed = parseSseChunk<ChatEvent>(buffer + value);
          buffer = parsed.rest;
          for (const event of parsed.events) {
            if (event.type === "reply" || event.type === "error") finished = true;
            handleEvent(event, tempId);
          }
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      if (!finished && !controller.signal.aborted) fail("network");
    },
    [busy, hasSite, projectId, uiLocale, handleEvent],
  );

  useEffect(() => {
    if (error) toast.error(t(`errors.${error}`));
  }, [error, t]);

  const left = Math.max(0, usage.limit - usage.used);

  return (
    <section
      aria-label={t("title")}
      className={cn(
        "bg-background flex min-h-0 flex-col overflow-hidden rounded-xl border",
        className,
      )}
    >
      {hasSite && (
        <p className="text-muted-foreground border-b px-4 py-2 text-xs" title={t("usageHint")}>
          {t("usage", { left, limit: usage.limit })}
        </p>
      )}

      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <div className="text-muted-foreground space-y-3 text-sm">
            <p>{hasSite ? t("empty") : t("noSite")}</p>
            {hasSite && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((key) => (
                  <Button
                    key={key}
                    variant="outline"
                    size="sm"
                    className="h-auto py-1.5 text-left whitespace-normal"
                    onClick={() => void send(t(`suggestions.${key}`))}
                  >
                    <Sparkles />
                    {t(`suggestions.${key}`)}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div
              key={m.id.startsWith("temp-") ? `${m.content}-${m.createdAt}` : m.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "bg-muted rounded-bl-sm",
                )}
              >
                {m.content}
                {m.role === "assistant" && m.action === "github_export" && hasSite && (
                  <GitHubExportButton target={github} size="sm" className="mt-2" />
                )}
                {m.role === "assistant" && m.action === "edit" && (
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="text-primary flex items-center gap-1 font-medium">
                      <Check className="size-3.5" aria-hidden />
                      {t("applied")}
                    </span>
                    {m.resultVersionId && m.resultVersionId === currentVersionId && (
                      <button
                        type="button"
                        onClick={() => undo(m.resultVersionId!)}
                        disabled={undoing || busy}
                        className="text-muted-foreground hover:text-foreground flex items-center gap-1 underline-offset-2 hover:underline disabled:opacity-50"
                      >
                        {undoing ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden />
                        ) : (
                          <Undo2 className="size-3.5" aria-hidden />
                        )}
                        {t("undo")}
                      </button>
                    )}
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {busy && (
          <div className="text-muted-foreground flex items-center gap-2 text-sm" role="status">
            <Bot className="size-4" aria-hidden />
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            {t(`steps.${step}`)}
          </div>
        )}
        {error && !busy && (
          <p role="alert" className="text-destructive text-sm">
            {t(`errors.${error}`)}
          </p>
        )}
      </div>

      <form
        className="flex items-end gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(draft);
            }
          }}
          placeholder={hasSite ? t("placeholder") : t("noSiteShort")}
          aria-label={t("placeholder")}
          maxLength={CHAT_MESSAGE_MAX}
          rows={2}
          disabled={!hasSite}
          className="max-h-40 min-h-10 resize-none"
        />
        <Button
          type="submit"
          size="icon"
          aria-label={t("send")}
          disabled={!hasSite || busy || !draft.trim()}
        >
          {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
        </Button>
      </form>
    </section>
  );
}
