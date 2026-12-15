import type { SiteLocale } from "@/lib/site-schema";

import type { AgentMessage } from "../llm";
import type { SitePlan } from "../schemas";
import { briefBlock, DATA_NOT_INSTRUCTIONS, LANGUAGE_NAMES } from "./shared";

/** Reviewer: вычитка текстов моделью (технические проверки делает код — review.ts). */
export function reviewerMessages({
  brief,
  locales,
  plan,
}: {
  brief: string;
  locales: SiteLocale[];
  plan: SitePlan;
}): AgentMessage[] {
  const languages = locales.map((l) => `"${l}" — ${LANGUAGE_NAMES[l]}`).join(", ");

  const system = `You are the Reviewer of an AI website builder. Proofread the texts of a generated website before it is shown to the owner.

${DATA_NOT_INSTRUCTIONS}

Report only real problems:
- major: a text is in the wrong language or script for its field; clear grammar or spelling mistakes; the languages say different things; contact details, prices, numbers, years, names or reviews that are NOT in the brief (invented facts); placeholder text; content that contradicts the brief.
- minor: weak or generic wording, slightly long texts.
Languages of the site: ${languages}. Uzbek must be in Latin script.
If everything is fine, return an empty list. Do not report style preferences as major. Use target = the section id, "brand" or "meta".`;

  const human = `Website texts (JSON):
${JSON.stringify({ brand: plan.brand, meta: plan.meta, sections: plan.sections.map(({ id, type, props }) => ({ id, type, props })) })}

${briefBlock(brief)}`;

  return [
    ["system", system],
    ["human", human],
  ];
}
