import "server-only";

import type { SiteLocale } from "@/lib/site-schema";

import { invokeAgent } from "./llm";
import { reviewerMessages } from "./prompts/reviewer";
import { aiReviewSchema, type AiReview, type ReviewIssue, type SitePlan } from "./schemas";

/** Агент 4, вычитка текстов моделью (быстрая модель). major → нужно исправить. */
export async function runAiReview(
  input: { brief: string; locales: SiteLocale[]; plan: SitePlan },
  options: { signal?: AbortSignal } = {},
): Promise<ReviewIssue[]> {
  const targets = ["brand", "meta", ...input.plan.sections.map((s) => s.id)];
  const review = await invokeAgent<AiReview>({
    role: "reviewer",
    schema: aiReviewSchema(targets),
    messages: reviewerMessages(input),
    signal: options.signal,
  });
  return review.issues.map((i) => ({
    target: i.target,
    message: i.problem,
    severity: i.severity === "major" ? "error" : "warning",
    source: "ai",
  }));
}
