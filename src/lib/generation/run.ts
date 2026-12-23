import {
  AiConfigError,
  isAiBusyError,
  withAiUsage,
  type AiTokens,
  type AiUsage,
} from "@/lib/agents/llm";
import {
  routeAfterReview,
  type createGenerationGraph,
  type GenerationInput,
  type GenerationStateType,
} from "@/lib/agents/graph";
import {
  GENERATION_STEPS,
  type AiRequests,
  type GenerationEvent,
  type GenerationStep,
} from "./events";

export type { GenerationEvent } from "./events";
import type { Site } from "@/lib/site-schema";

/** Операции с базой — зависимость, чтобы тестировать без базы. */
export type GenerationStore = {
  setStep: (step: GenerationStep, requests: AiRequests) => Promise<void>;
  complete: (
    site: Site,
    info: { reviewAttempts: number; requests: AiRequests; tokens?: AiTokens },
  ) => Promise<{ versionId: string; versionNumber: number } | null>;
  fail: (error: string, requests: AiRequests, tokens?: AiTokens) => Promise<void>;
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
  // Счётчик запросов к Gemini за эту генерацию: живые обновления — событием usage.
  const usage: AiUsage = {};
  const tokens: AiTokens = { input: 0, output: 0 };
  const requests = () => byStep(usage);
  return withAiUsage(
    usage,
    () => emit({ type: "usage", requests: requests() }),
    () => run({ graph, input, store, emit, signal, requests, tokens }),
    tokens,
  );
}

async function run({
  graph,
  input,
  store,
  emit,
  signal,
  requests,
  tokens,
}: {
  graph: ReturnType<typeof createGenerationGraph>;
  input: GenerationInput;
  store: GenerationStore;
  emit: (event: GenerationEvent) => void;
  signal?: AbortSignal;
  requests: () => AiRequests;
  tokens: AiTokens;
}): Promise<GenerationEvent> {
  const finish = (event: GenerationEvent) => {
    emit(event);
    return event;
  };
  const startStep = async (step: GenerationStep, fixRound?: number) => {
    emit({ type: "step", step, status: "started", ...(fixRound ? { fixRound } : {}) });
    await store.setStep(step, requests());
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
      const saved = await store.complete(state.site, {
        reviewAttempts: state.fixRounds,
        requests: requests(),
        tokens,
      });
      if (saved) return finish({ type: "done", ...saved, requests: requests() });
      return finish({ type: "error", code: "timeout", requests: requests() });
    }

    await store.fail(state.error || "Generation failed", requests(), tokens);
    return finish({ type: "error", code: "failed", requests: requests() });
  } catch (error) {
    const code: Extract<GenerationEvent, { type: "error" }>["code"] =
      error instanceof AiConfigError
        ? "aiUnavailable"
        : isAiBusyError(error)
          ? "aiBusy"
          : signal?.aborted
            ? "timeout"
            : "internal";
    console.error("Generation error", code, error);
    await store
      .fail(
        `${code}: ${error instanceof Error ? error.message : String(error)}`,
        requests(),
        tokens,
      )
      .catch((e: unknown) => console.error("Could not mark generation as failed", e));
    return finish({ type: "error", code, requests: requests() });
  }
}

/** Запросы по ролям агентов → по шагам генерации (у генерации роль = шаг). */
function byStep(usage: AiUsage): AiRequests {
  const result: AiRequests = {};
  for (const step of GENERATION_STEPS) if (usage[step]) result[step] = usage[step];
  return result;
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
