import { AiConfigError } from "@/lib/agents/llm";
import {
  routeAfterReview,
  type createGenerationGraph,
  type GenerationInput,
  type GenerationStateType,
} from "@/lib/agents/graph";
import type { GenerationStep } from "@/lib/db/queries/generations";
import type { Site } from "@/lib/site-schema";

/** События для браузера (SSE). Тексты для людей — в переводах интерфейса, тут только коды. */
export type GenerationEvent =
  | { type: "started"; generationId: string }
  | { type: "step"; step: GenerationStep; status: "started" | "done"; fixRound?: number }
  | { type: "done"; versionId: string; versionNumber: number }
  | { type: "error"; code: "failed" | "timeout" | "aiUnavailable" | "internal" };

/** Операции с базой — зависимость, чтобы тестировать без базы. */
export type GenerationStore = {
  setStep: (step: GenerationStep) => Promise<void>;
  complete: (
    site: Site,
    info: { reviewAttempts: number },
  ) => Promise<{ versionId: string; versionNumber: number } | null>;
  fail: (error: string) => Promise<void>;
};

const NEXT_STEP: Partial<Record<string, GenerationStep>> = {
  planner: "designer",
  designer: "builder",
  builder: "reviewer",
};

/**
 * Прогоняет граф генерации, сообщает о каждом шаге и в конце сохраняет версию
 * или возвращает кредит. Никогда не бросает исключений — итог всегда в событии.
 */
export async function runSiteGeneration({
  graph,
  input,
  store,
  emit,
  signal,
}: {
  graph: ReturnType<typeof createGenerationGraph>;
  input: GenerationInput;
  store: GenerationStore;
  emit: (event: GenerationEvent) => void;
  signal?: AbortSignal;
}): Promise<GenerationEvent> {
  const finish = (event: GenerationEvent) => {
    emit(event);
    return event;
  };
  const startStep = async (step: GenerationStep, fixRound?: number) => {
    emit({ type: "step", step, status: "started", ...(fixRound ? { fixRound } : {}) });
    await store.setStep(step);
  };

  // Состояние графа собираем из обновлений, чтобы знать итог и следующий шаг.
  let state = { ...defaultState(), input } as GenerationStateType;

  try {
    await startStep("planner");
    const stream = await graph.stream({ input }, { streamMode: "updates", signal });

    for await (const update of stream) {
      for (const [node, patch] of Object.entries(update)) {
        state = { ...state, ...(patch as Partial<GenerationStateType>) };
        if (
          node === "planner" ||
          node === "designer" ||
          node === "builder" ||
          node === "reviewer"
        ) {
          emit({ type: "step", step: node, status: "done" });
        }
        const next =
          node === "reviewer"
            ? routeAfterReview(state) === "builder"
              ? "builder"
              : undefined
            : NEXT_STEP[node];
        if (next) await startStep(next, node === "reviewer" ? state.fixRounds + 1 : undefined);
      }
    }

    if (state.status === "succeeded" && state.site) {
      const saved = await store.complete(state.site, { reviewAttempts: state.fixRounds });
      if (saved) return finish({ type: "done", ...saved });
      return finish({ type: "error", code: "timeout" });
    }

    await store.fail(state.error || "Generation failed");
    return finish({ type: "error", code: "failed" });
  } catch (error) {
    const code: Extract<GenerationEvent, { type: "error" }>["code"] =
      error instanceof AiConfigError ? "aiUnavailable" : signal?.aborted ? "timeout" : "internal";
    console.error("Generation error", code, error);
    await store
      .fail(`${code}: ${error instanceof Error ? error.message : String(error)}`)
      .catch((e: unknown) => console.error("Could not mark generation as failed", e));
    return finish({ type: "error", code });
  }
}

function defaultState(): Omit<GenerationStateType, "input"> {
  return {
    plan: null,
    design: null,
    draft: null,
    site: null,
    issues: [],
    warnings: [],
    fixRounds: 0,
    status: "running",
    error: null,
  };
}
