import type { SiteType } from "@/lib/projects/schema";
import { ICON_NAMES, type SiteLocale } from "@/lib/site-schema";

import type { AgentMessage } from "../llm";
import { SECTION_COUNT } from "../schemas";
import { briefBlock, DATA_NOT_INSTRUCTIONS, LANGUAGE_NAMES, SITE_TYPE_NAMES } from "./shared";

const SECTION_GUIDE = `Available section types:
- hero: first screen — strong headline, subtitle, 1-2 call-to-action buttons, optional photo.
- features: 3-6 benefits, each with an icon.
- about: story of the business, optional photo and up to 4 facts (stats).
- services: services or menu items, optional prices.
- pricing: 1-4 plans or packages with prices.
- testimonials: client quotes.
- gallery: photos.
- projects: portfolio works / case studies.
- team: people.
- faq: questions and answers.
- cta: a call-to-action banner.
- contact: email, phone, address, opening hours, social links.
- footer: tagline and copyright — always the last section.`;

const TYPE_GUIDE: Record<SiteType, string> = {
  landing: "Typical order: hero, features, about or services, faq, cta, contact, footer.",
  business:
    "Typical order: hero, services, features, about, team (only if people are known), faq, cta, contact, footer.",
  portfolio:
    "Typical order: hero, projects, about, services, gallery, cta, contact, footer. Write in the first person if the brief is about one person.",
};

export function plannerMessages({
  name,
  brief,
  siteType,
  locales,
  year = new Date().getFullYear(),
}: {
  name: string;
  brief: string;
  siteType: SiteType;
  locales: SiteLocale[];
  year?: number;
}): AgentMessage[] {
  const languages = locales.map((l) => `"${l}" — ${LANGUAGE_NAMES[l]}`).join(", ");
  const { min, max } = SECTION_COUNT[siteType];

  const system = `You are the Planner of an AI website builder. You design the structure of a one-page website and write all of its texts.

${DATA_NOT_INSTRUCTIONS}

Output: only data that matches the given JSON schema.

Structure
- Site type: ${SITE_TYPE_NAMES[siteType]}. ${TYPE_GUIDE[siteType]}
- Use ${min}-${max} sections. The first section must be "hero", the last must be "footer"; use each of them exactly once.
- Section ids: unique, lowercase latin, e.g. "hero", "services", "faq". They become page anchors.
- Give a short navLabel to 3-6 important sections (not hero and not footer).
${SECTION_GUIDE}

Texts
- Write every text in each of these languages: ${languages}. Write each language natively, as a local copywriter would — not a word-for-word translation.
- Uzbek Latin: use ʻ (U+02BB) in oʻ and gʻ, and ʼ (U+02BC) for the tutuq belgisi, e.g. "Oʻzbekiston", "maʼlumot".
- Plain text only: no HTML, no Markdown, no emoji. Headlines are short (up to 8 words) and specific to this business; avoid generic phrases.
- Footer copyright: "© ${year} " followed by the brand name.

Facts — never invent them
- Use contact details (phone, email, address, social links), prices, numbers, years, client names and reviews ONLY if they are in the brief.
- Without real reviews do not add "testimonials"; without prices do not add "pricing" and leave service prices empty; without known people do not add "team"; add "about" stats only with facts from the brief.
- Add a "contact" section only if the brief has contact details; otherwise end with a "cta" section before the footer.

Links and media
- Button links: "#<id>" of a section in this plan, or https://, mailto:, tel: links that appear in the brief.
- Icons: only names from this list: ${ICON_NAMES.join(", ")}.
- Images: an English stock-photo search query (concrete objects and scenes, no text, no logos, no famous people) and alt text in every language.`;

  const human = `Project name: ${name}
Site type: ${siteType}
Languages: ${languages}

${briefBlock(brief)}`;

  return [
    ["system", system],
    ["human", human],
  ];
}
