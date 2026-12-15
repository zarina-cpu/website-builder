import "server-only";

import type { SiteType } from "@/lib/projects/schema";
import type { SiteLocale } from "@/lib/site-schema";

import { invokeAgent } from "./llm";
import { plannerMessages } from "./prompts/planner";
import { authoringLocales, sitePlanSchema, type SitePlan } from "./schemas";
import { validatePlan } from "./validate";

export type PlannerInput = {
  name: string;
  brief: string;
  siteType: SiteType;
  /** Языки сайта; uz-Cyrl агент не пишет — его даст транслитерация из uz. */
  locales: SiteLocale[];
};

/** Агент 1: структура сайта и все тексты на языках сайта (SPEC §3.3). */
export function runPlanner(input: PlannerInput, options: { signal?: AbortSignal } = {}) {
  const locales = authoringLocales(input.locales);
  return invokeAgent<SitePlan>({
    role: "planner",
    schema: sitePlanSchema(locales, input.siteType),
    messages: plannerMessages({ ...input, locales }),
    validate: (plan) => validatePlan(plan, input.siteType),
    signal: options.signal,
  });
}
