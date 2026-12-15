import "server-only";

import type { SiteLocale } from "@/lib/site-schema";

import { invokeAgent } from "./llm";
import { builderFixMessages } from "./prompts/builder";
import { planFixSchema, type PlanFix, type ReviewIssue, type SitePlan } from "./schemas";

/**
 * Агент 3, режим исправлений (SPEC §3.3): переписывает только секции, brand и meta,
 * к которым есть замечания. Первая сборка сайта — без LLM (assemble.ts).
 */
export async function runBuilderFix(
  input: { brief: string; locales: SiteLocale[]; plan: SitePlan; issues: ReviewIssue[] },
  options: { signal?: AbortSignal } = {},
): Promise<SitePlan> {
  const targets = new Set(input.issues.map((i) => i.target));
  const fix = await invokeAgent<PlanFix>({
    role: "builder",
    schema: planFixSchema(input.locales),
    messages: builderFixMessages(input),
    validate: (f) => validateFix(f, input.plan, targets),
    signal: options.signal,
  });
  return applyFix(input.plan, fix);
}

export function validateFix(fix: PlanFix, plan: SitePlan, targets: Set<string>): string[] {
  const problems: string[] = [];
  for (const section of fix.sections) {
    const original = plan.sections.find((s) => s.id === section.id);
    if (!original || !targets.has(section.id)) {
      problems.push(`Section "${section.id}" was not requested; return only the listed parts.`);
    } else if (original.type !== section.type) {
      problems.push(`Section "${section.id}" must keep its type "${original.type}".`);
    }
  }
  return problems;
}

/** Подставляет исправленные части в план; порядок секций не меняется. */
export function applyFix(plan: SitePlan, fix: PlanFix): SitePlan {
  const fixed = new Map(fix.sections.map((s) => [s.id, s]));
  return {
    ...plan,
    brand: fix.brand ?? plan.brand,
    meta: fix.meta ?? plan.meta,
    sections: plan.sections.map((s) => {
      const replacement = fixed.get(s.id);
      // purpose и navLabel не трогаем, если модель их не вернула.
      return replacement && replacement.type === s.type ? { ...s, ...replacement } : s;
    }),
  };
}
