"use client";

import { AlertCircle, Check, Circle, Loader2, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import {
  GENERATION_STEPS,
  parseSseChunk,
  toGenerationError,
  type GenerationError,
  type GenerationStep,
} from "@/lib/generation/events";
import { cn } from "@/lib/utils";

/** Последний запуск генерации — с сервера (для показа прогресса после перезагрузки). */
export type LatestGeneration = {
  status: "running" | "succeeded" | "failed";
  currentStep: GenerationStep | null;
} | null;

type Local =
  | { phase: "running"; step: GenerationStep; fixRound?: number }
  | { phase: "error"; code: GenerationError }
  | { phase: "done" };

/** Как часто обновлять страницу, пока генерация идёт в другой вкладке / после перезагрузки. */
const POLL_MS = 3000;

/**
 * Генерация сайта в рабочей области: кнопка «Сгенерировать», живой прогресс по шагам
 * агентов (поток SSE из /api/generate), ошибки и повтор. Сайт появляется в превью
 * после router.refresh() — страница перечитывает текущую версию с сервера.
 */
export function GenerationPanel({
  projectId,
  hasSite,
  credits,
  latest,
  autoStart,
}: {
  projectId: string;
  hasSite: boolean;
  credits: number;
  latest: LatestGeneration;
  autoStart: boolean;
}) {
  const t = useTranslations("Workspace.generation");
  const router = useRouter();
  const [local, setLocal] = useState<Local | null>(null);
  const [, startRefresh] = useTransition();
  const abortRef = useRef<AbortController | null>(null);
  const autoStartedRef = useRef(false);

  const refresh = useCallback(() => startRefresh(() => router.refresh()), [router]);

  const serverRunning = latest?.status === "running";
  const view: Local | null =
    local ??
    (serverRunning
      ? { phase: "running", step: latest.currentStep ?? "planner" }
      : !hasSite && latest?.status === "failed"
        ? { phase: "error", code: "failed" }
        : null);

  const start = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLocal({ phase: "running", step: "planner" });

    let response: Response;
    try {
      response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
        signal: controller.signal,
      });
    } catch {
      if (!controller.signal.aborted) setLocal({ phase: "error", code: "network" });
      return;
    }

    if (!response.ok || !response.body) {
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
      const code = toGenerationError(body?.error);
      if (code === "busy") {
        // Уже идёт (другая вкладка) — следим за ней через обновление страницы.
        setLocal(null);
        refresh();
        return;
      }
      setLocal({ phase: "error", code });
      return;
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    let finished = false;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const parsed = parseSseChunk(buffer + value);
        buffer = parsed.rest;
        for (const event of parsed.events) {
          if (event.type === "step" && event.status === "started") {
            setLocal({ phase: "running", step: event.step, fixRound: event.fixRound });
          } else if (event.type === "done") {
            finished = true;
            setLocal({ phase: "done" });
            toast.success(t("doneToast"));
            refresh();
          } else if (event.type === "error") {
            finished = true;
            setLocal({ phase: "error", code: toGenerationError(event.code) });
            refresh();
          }
        }
      }
    } catch {
      if (controller.signal.aborted) return;
    }
    if (!finished && !controller.signal.aborted) {
      // Связь оборвалась, но генерация на сервере продолжается — следим за ней.
      setLocal(null);
      refresh();
    }
  }, [projectId, refresh, t]);

  // Закрыли страницу — перестаём слушать поток (генерация на сервере доводится до конца).
  useEffect(() => () => abortRef.current?.abort(), []);

  // Сразу после создания проекта (?generate=1) — запускаем генерацию один раз.
  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    // Таймер (а не вызов сразу): в dev React запускает эффект дважды — сработает один раз.
    const id = setTimeout(() => {
      autoStartedRef.current = true;
      const url = new URL(window.location.href);
      url.searchParams.delete("generate");
      window.history.replaceState(null, "", url);
      if (!hasSite && !serverRunning && credits > 0) void start();
    }, 0);
    return () => clearTimeout(id);
  }, [autoStart, hasSite, serverRunning, credits, start]);

  // Генерация идёт, но поток не наш (перезагрузка, другая вкладка) — опрашиваем сервер.
  useEffect(() => {
    if (local || !serverRunning) return;
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [local, serverRunning, refresh]);

  if (view?.phase === "done" && hasSite) return null;
  if (!view && hasSite) return null;

  return (
    <section
      aria-live="polite"
      className={cn(
        "rounded-xl border p-4 transition-colors sm:p-5",
        view?.phase === "error"
          ? "border-destructive/30 bg-destructive/5"
          : "border-primary/20 bg-primary/5",
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {!view && (
          <Fade key="idle">
            <Idle credits={credits} onStart={start} />
          </Fade>
        )}
        {(view?.phase === "running" || view?.phase === "done") && (
          <Fade key="running">
            <Progress view={view} />
          </Fade>
        )}
        {view?.phase === "error" && (
          <Fade key="error">
            <ErrorState code={view.code} credits={credits} onRetry={start} />
          </Fade>
        )}
      </AnimatePresence>
    </section>
  );
}

function Fade({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.div>
  );
}

function Idle({ credits, onStart }: { credits: number; onStart: () => void }) {
  const t = useTranslations("Workspace.generation");
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <Sparkles className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="space-y-0.5 text-sm">
          <p className="font-medium">{t("idle.title")}</p>
          <p className="text-muted-foreground">{t("idle.text")}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
        {credits > 0 ? (
          <Button onClick={onStart}>
            <Sparkles />
            {t("start")}
          </Button>
        ) : (
          <Button asChild>
            <Link href="/dashboard/billing">{t("buyCredits")}</Link>
          </Button>
        )}
        <p className="text-muted-foreground text-xs">
          {credits > 0 ? t("cost", { credits }) : t("noCreditsHint")}
        </p>
      </div>
    </div>
  );
}

function Progress({ view }: { view: Extract<Local, { phase: "running" | "done" }> }) {
  const t = useTranslations("Workspace.generation");
  const currentIndex =
    view.phase === "done" ? GENERATION_STEPS.length : GENERATION_STEPS.indexOf(view.step);

  return (
    <div className="space-y-4">
      <div className="space-y-0.5">
        <p className="font-medium">{view.phase === "done" ? t("doneTitle") : t("runningTitle")}</p>
        <p className="text-muted-foreground text-sm">{t("runningText")}</p>
      </div>
      <ol className="grid gap-2 sm:grid-cols-4">
        {GENERATION_STEPS.map((step, index) => {
          const state = index < currentIndex ? "done" : index === currentIndex ? "active" : "todo";
          const fixing =
            state === "active" && step === "builder" && view.phase === "running" && view.fixRound;
          return (
            <li
              key={step}
              aria-current={state === "active" ? "step" : undefined}
              className={cn(
                "bg-background flex items-start gap-2 rounded-lg border p-3 text-sm transition-colors",
                state === "active" && "border-primary ring-primary/20 ring-2",
                state === "todo" && "text-muted-foreground",
              )}
            >
              {state === "done" ? (
                <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
              ) : state === "active" ? (
                <Loader2 className="text-primary mt-0.5 size-4 shrink-0 animate-spin" aria-hidden />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0" aria-hidden />
              )}
              <span>
                <span className="block font-medium">{t(`steps.${step}.title`)}</span>
                <span className="text-muted-foreground block text-xs">
                  {fixing ? t("fixing", { round: view.fixRound ?? 1 }) : t(`steps.${step}.text`)}
                </span>
                <span className="sr-only">{t(`stepState.${state}`)}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ErrorState({
  code,
  credits,
  onRetry,
}: {
  code: GenerationError;
  credits: number;
  onRetry: () => void;
}) {
  const t = useTranslations("Workspace.generation");
  const canRetry = !["noCredits", "unauthorized", "notFound", "aiUnavailable"].includes(code);
  // Кредит при ошибке во время генерации возвращается — говорим об этом прямо.
  const refunded = ["failed", "timeout", "aiBusy", "internal"].includes(code);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div role="alert" className="flex gap-3">
        <AlertCircle className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="space-y-0.5 text-sm">
          <p className="font-medium">{t("errorTitle")}</p>
          <p className="text-muted-foreground">
            {t(`errors.${code}`)}
            {refunded && ` ${t("refunded")}`}
          </p>
        </div>
      </div>
      {code === "noCredits" ? (
        <Button asChild className="shrink-0">
          <Link href="/dashboard/billing">{t("buyCredits")}</Link>
        </Button>
      ) : (
        canRetry &&
        credits > 0 && (
          <Button variant="outline" className="shrink-0" onClick={onRetry}>
            {t("retry")}
          </Button>
        )
      )}
    </div>
  );
}
