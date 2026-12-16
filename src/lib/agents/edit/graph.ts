import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";

import type { Site } from "@/lib/site-schema";

import { applyEdit, decodeOps, type RawPatchOp } from "./apply";
import type { ChatTurn } from "./context";
import type { JsonPatchOp } from "./json-patch";
import type { EditOutput, EditReview, RouteResult } from "./schemas";

/**
 * Граф правок через чат (SPEC §4.1):
 *
 *   START → router ─┬─ edit ──→ editor ─ok→ reviewer ─ok→ done → END
 *                   │             ↑  │fail       │problems
 *                   │             └──┴───────────┘  (≤ 2 попыток, затем rejected)
 *                   ├─ edit, но лимит правок исчерпан → END (limited)
 *                   └─ answer / github_export / regenerate → END (ответ текстом)
 *
 * Граф не трогает базу: сохранение версии и дневной лимит — снаружи (saveChatEdit).
 */

export type EditInput = {
  site: Site;
  message: string;
  history: ChatTurn[];
  /** Секция, выбранная кликом в превью. */
  focusSectionId?: string;
  /** Сколько правок осталось на сегодня; 0 — правка не выполняется (status limited). */
  editsLeft?: number;
};

type Ctx = { signal?: AbortSignal };

export type EditDeps = {
  route: (input: EditInput, ctx: Ctx) => Promise<RouteResult>;
  edit: (
    input: EditInput & {
      route: RouteResult;
      previous?: { ops: RawPatchOp[]; problems: string[] };
    },
    ctx: Ctx,
  ) => Promise<EditOutput>;
  review: (
    input: EditInput & { after: Site; changedSectionIds: string[] },
    ctx: Ctx,
  ) => Promise<EditReview>;
};

/** Сколько раз Editor может попробовать (первая попытка + 1 исправление). */
export const MAX_EDIT_ATTEMPTS = 2;

export type EditCandidate = {
  site: Site;
  patch: JsonPatchOp[];
  rawOps: RawPatchOp[];
  changedSectionIds: string[];
  summary: string;
};

export type EditStatus =
  "running" | "edited" | "limited" | "answered" | "github_export" | "regenerate" | "rejected";

const last = <T>(initial: () => T) =>
  Annotation<T>({ reducer: (_, next) => next, default: initial });

export const EditState = Annotation.Root({
  input: Annotation<EditInput>,
  route: last<RouteResult | null>(() => null),
  attempts: last<number>(() => 0),
  /** Отклонённая попытка — Editor получает её с замечаниями. */
  previous: last<{ ops: RawPatchOp[]; problems: string[] } | null>(() => null),
  candidate: last<EditCandidate | null>(() => null),
  /** Замечания проверки моделью, оставшиеся после всех попыток. */
  warnings: last<string[]>(() => []),
  status: last<EditStatus>(() => "running"),
  /** Текст ответа пользователю (summary правки или ответ на вопрос). */
  reply: last<string>(() => ""),
  /** Почему правка не удалась (для журнала; пользователю — общий текст). */
  problems: last<string[]>(() => []),
});

export type EditStateType = typeof EditState.State;

const ctx = (config: LangGraphRunnableConfig): Ctx => ({ signal: config.signal });

export function createEditGraph(deps: EditDeps) {
  const graph = new StateGraph(EditState)
    .addNode("router", async (state, config) => {
      const route = await deps.route(state.input, ctx(config));
      if (route.intent === "edit") {
        // Лимит правок проверяем до Editor — дорогие вызовы не тратятся впустую.
        const left = state.input.editsLeft ?? Infinity;
        return left > 0 ? { route } : { route, status: "limited" as const };
      }
      const status: EditStatus = route.intent === "answer" ? "answered" : route.intent;
      return { route, status, reply: route.answer };
    })
    .addNode("editor", async (state, config) => {
      const attempts = state.attempts + 1;
      const out = await deps.edit(
        { ...state.input, route: state.route!, previous: state.previous ?? undefined },
        ctx(config),
      );
      const decoded = decodeOps(out.ops);
      if (decoded.problems.length) {
        return {
          attempts,
          candidate: null,
          previous: { ops: out.ops, problems: decoded.problems },
        };
      }
      const result = applyEdit(state.input.site, decoded.ops);
      if (!result.ok) {
        return { attempts, candidate: null, previous: { ops: out.ops, problems: result.problems } };
      }
      return {
        attempts,
        previous: null,
        candidate: {
          site: result.site,
          patch: decoded.ops,
          rawOps: out.ops,
          changedSectionIds: result.changedSectionIds,
          summary: out.summary,
        },
      };
    })
    .addNode("reviewer", async (state, config) => {
      const candidate = state.candidate!;
      const review = await deps.review(
        { ...state.input, after: candidate.site, changedSectionIds: candidate.changedSectionIds },
        ctx(config),
      );
      if (review.done && review.problems.length === 0) return { warnings: [] };
      const problems = review.problems.length ? review.problems : ["The request is not done."];
      if (state.attempts < MAX_EDIT_ATTEMPTS) {
        return { candidate: null, previous: { ops: candidate.rawOps, problems } };
      }
      // Технически правка корректна — сохраняем, а замечания модели оставляем в журнале.
      return { warnings: problems };
    })
    .addNode("done", (state) => ({ status: "edited" as const, reply: state.candidate!.summary }))
    .addNode("rejected", (state) => ({
      status: "rejected" as const,
      problems: state.previous?.problems ?? [],
    }))
    .addEdge(START, "router")
    .addConditionalEdges("router", (s) => (s.status === "running" ? "editor" : END), [
      "editor",
      END,
    ])
    .addConditionalEdges("editor", routeAfterEditor, ["reviewer", "editor", "rejected"])
    .addConditionalEdges("reviewer", (s) => (s.candidate ? "done" : "editor"), ["done", "editor"])
    .addEdge("done", END)
    .addEdge("rejected", END);

  return graph.compile();
}

export function routeAfterEditor(state: EditStateType): "reviewer" | "editor" | "rejected" {
  if (state.candidate) return "reviewer";
  return state.attempts < MAX_EDIT_ATTEMPTS ? "editor" : "rejected";
}
