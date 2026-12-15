import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";

import type { SiteType } from "@/lib/projects/schema";
import type { Site, SiteInput, SiteLocale } from "@/lib/site-schema";

import { assembleSite } from "./assemble";
import type { Design } from "./designer";
import { noImages, type ImageResolver } from "./images";
import { checkSite } from "./review";
import { authoringLocales, type ReviewIssue, type SitePlan } from "./schemas";

/**
 * Граф генерации сайта (SPEC §3.1):
 *
 *   START → planner → designer → builder → reviewer ──ok──→ finalize → END
 *                                   ↑          │
 *                                   └── fix ───┘   (≤ 2 раз, затем failed)
 *
 * Агенты передаются зависимостями: в приложении — настоящие (default-deps.ts),
 * в тестах — заглушки. Сохранение в базу и списание кредита — снаружи (шаг 4.4).
 */

export type GenerationInput = {
  name: string;
  brief: string;
  siteType: SiteType;
  locales: SiteLocale[];
  defaultLocale: SiteLocale;
};

type Ctx = { signal?: AbortSignal };

export type GenerationDeps = {
  planner: (input: GenerationInput, ctx: Ctx) => Promise<SitePlan>;
  designer: (
    input: { brief: string; siteType: SiteType; locales: SiteLocale[]; plan: SitePlan },
    ctx: Ctx,
  ) => Promise<Design>;
  /** Исправление частей плана по замечаниям (LLM). */
  fixer: (
    input: { brief: string; locales: SiteLocale[]; plan: SitePlan; issues: ReviewIssue[] },
    ctx: Ctx,
  ) => Promise<SitePlan>;
  /** Вычитка текстов моделью. */
  aiReview: (
    input: { brief: string; locales: SiteLocale[]; plan: SitePlan },
    ctx: Ctx,
  ) => Promise<ReviewIssue[]>;
  resolveImage?: ImageResolver;
};

/** Сколько раз можно вернуть сайт на исправление. */
export const MAX_FIX_ROUNDS = 2;

const last = <T>(initial: () => T) =>
  Annotation<T>({ reducer: (_, next) => next, default: initial });

export const GenerationState = Annotation.Root({
  input: Annotation<GenerationInput>,
  plan: last<SitePlan | null>(() => null),
  design: last<Design | null>(() => null),
  /** Собранный, но ещё не проверенный сайт. */
  draft: last<SiteInput | null>(() => null),
  /** Проверенный сайт — результат. */
  site: last<Site | null>(() => null),
  /** Замечания, которые нужно исправить (error). */
  issues: last<ReviewIssue[]>(() => []),
  /** Замечания, оставленные как есть (warning и неисправленные замечания AI). */
  warnings: last<ReviewIssue[]>(() => []),
  fixRounds: last<number>(() => 0),
  status: last<"running" | "succeeded" | "failed">(() => "running"),
  error: last<string | null>(() => null),
});

export type GenerationStateType = typeof GenerationState.State;
export type GenerationNode =
  "planner" | "designer" | "builder" | "reviewer" | "finalize" | "failed";

export function createGenerationGraph(deps: GenerationDeps) {
  const resolveImage = deps.resolveImage ?? noImages;
  const ctx = (config: LangGraphRunnableConfig): Ctx => ({ signal: config.signal });
  const writeLocales = (state: GenerationStateType) => authoringLocales(state.input.locales);

  const graph = new StateGraph(GenerationState)
    .addNode("planner", async (state, config) => ({
      plan: await deps.planner(state.input, ctx(config)),
    }))
    .addNode("designer", async (state, config) => ({
      design: await deps.designer({ ...state.input, plan: state.plan! }, ctx(config)),
    }))
    .addNode("builder", async (state, config) => {
      let plan = state.plan!;
      let fixRounds = state.fixRounds;
      // Повторный заход — сначала исправляем замечания Reviewer-а.
      if (state.issues.length > 0) {
        plan = await deps.fixer(
          { brief: state.input.brief, locales: writeLocales(state), plan, issues: state.issues },
          ctx(config),
        );
        fixRounds += 1;
      }
      const draft = await assembleSite({
        plan,
        design: state.design!,
        siteType: state.input.siteType,
        locales: state.input.locales,
        defaultLocale: state.input.defaultLocale,
        resolveImage,
      });
      return { plan, draft, fixRounds, issues: [] };
    })
    .addNode("reviewer", async (state, config) => {
      const checked = checkSite(state.draft!);
      let issues = checked.issues;
      // Модель вычитывает тексты, только если технически сайт в порядке.
      if (issues.length === 0) {
        issues = await deps.aiReview(
          { brief: state.input.brief, locales: writeLocales(state), plan: state.plan! },
          ctx(config),
        );
      }
      return {
        site: checked.site,
        issues: issues.filter((i) => i.severity === "error"),
        warnings: [...state.warnings, ...issues.filter((i) => i.severity === "warning")],
      };
    })
    .addNode("finalize", (state) => ({
      status: "succeeded" as const,
      // Неисправленные замечания AI не мешают сайту — сохраняем их для журнала.
      warnings: [...state.warnings, ...state.issues],
      issues: [],
    }))
    .addNode("failed", (state) => ({
      status: "failed" as const,
      error: state.issues
        .slice(0, 5)
        .map((i) => `[${i.target}] ${i.message}`)
        .join("\n"),
    }))
    .addEdge(START, "planner")
    .addEdge("planner", "designer")
    .addEdge("designer", "builder")
    .addEdge("builder", "reviewer")
    .addConditionalEdges("reviewer", routeAfterReview, ["builder", "finalize", "failed"])
    .addEdge("finalize", END)
    .addEdge("failed", END);

  return graph.compile();
}

/** Куда идти после проверки. */
export function routeAfterReview(state: GenerationStateType): "builder" | "finalize" | "failed" {
  const { issues, site, fixRounds } = state;
  if (issues.length === 0 && site) return "finalize";

  // Ошибки темы или меню текстовыми правками не исправить.
  const fixable = issues.every((i) => i.target !== "site");
  if (fixable && fixRounds < MAX_FIX_ROUNDS) return "builder";

  // Остались только замечания модели к текстам, а сайт технически корректен — публикуем.
  if (site && issues.every((i) => i.source === "ai")) return "finalize";
  return "failed";
}
