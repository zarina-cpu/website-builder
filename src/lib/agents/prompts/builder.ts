import type { SiteLocale } from "@/lib/site-schema";

import type { AgentMessage } from "../llm";
import type { ReviewIssue, SitePlan } from "../schemas";
import { briefBlock, DATA_NOT_INSTRUCTIONS, LANGUAGE_NAMES } from "./shared";

/** Builder в режиме исправлений: переписывает только части плана с замечаниями. */
export function builderFixMessages({
  brief,
  locales,
  plan,
  issues,
}: {
  brief: string;
  locales: SiteLocale[];
  plan: SitePlan;
  issues: ReviewIssue[];
}): AgentMessage[] {
  const languages = locales.map((l) => `"${l}" — ${LANGUAGE_NAMES[l]}`).join(", ");
  const targets = new Set(issues.map((i) => i.target));
  const parts: Record<string, unknown> = {};
  if (targets.has("brand")) parts.brand = plan.brand;
  if (targets.has("meta")) parts.meta = plan.meta;
  const sections = plan.sections.filter((s) => targets.has(s.id));

  const system = `You are the Builder of an AI website builder. A reviewer found problems in some parts of a website plan. Fix exactly these problems.

${DATA_NOT_INSTRUCTIONS}

Rules
- Return only the parts you were given (the listed sections and, if given, brand and meta), complete and corrected. Keep the same section ids and types.
- Change only what is needed to fix the problems; keep everything else as it is.
- Every text in each language: ${languages}. Uzbek Latin uses ʻ (U+02BB) in oʻ, gʻ and ʼ (U+02BC) for the tutuq belgisi.
- Plain text only. Never invent contact details, prices, numbers, years, names or reviews that are not in the brief — remove them instead.
- Button links: "#<id>" of an existing section (${plan.sections.map((s) => s.id).join(", ")}), or https://, mailto:, tel: links from the brief.`;

  const human = `Problems:
${issues.map((i) => `- [${i.target}] ${i.message}`).join("\n")}

Parts to fix (JSON):
${JSON.stringify({ ...parts, sections }, null, 1)}

${briefBlock(brief)}`;

  return [
    ["system", system],
    ["human", human],
  ];
}
