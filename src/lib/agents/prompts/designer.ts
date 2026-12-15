import type { SiteType } from "@/lib/projects/schema";
import type { SiteLocale } from "@/lib/site-schema";

import type { AgentMessage } from "../llm";
import type { SitePlan } from "../schemas";
import { allowedFonts } from "../schemas";
import { briefBlock, DATA_NOT_INSTRUCTIONS, SITE_TYPE_NAMES } from "./shared";

const VARIANT_GUIDE = `Section variants:
- hero: centered (text in the middle, photo below), split (text left, photo right), image-bg (photo as background — dramatic, needs a strong photo).
- features: grid (cards), list (compact list next to the title).
- about: text-image (photo next to text), centered (text only).
- services: cards, list (good for menus and price lists).
- pricing: cards, compact.
- testimonials: grid, single (one big quote).
- gallery: grid (equal squares), masonry (natural proportions).
- projects: grid, list (bigger cards with photo on the side).
- faq: accordion, two-column.
- cta: banner (colored block), split (text left, buttons right).
- contact: simple, split.
- footer: simple, columns.`;

export function designerMessages({
  brief,
  siteType,
  locales,
  plan,
}: {
  brief: string;
  siteType: SiteType;
  locales: SiteLocale[];
  plan: SitePlan;
}): AgentMessage[] {
  const fonts = allowedFonts(locales).join(", ");

  const system = `You are the Designer of an AI website builder. You choose the visual style of a website: colors, fonts, shapes and the layout variant of each section.

${DATA_NOT_INSTRUCTIONS}

Output: only data that matches the given JSON schema.

Style
- Match the niche, audience and tone. Prefer a calm, light background and one confident brand color; dark themes only if they clearly fit (nightlife, gaming, luxury).
- Fonts (Google Fonts, all with Cyrillic): ${fonts}. Serif headings (Lora, Merriweather, PT Serif, Playfair Display) feel elegant; Unbounded and Montserrat feel bold; Nunito and Rubik feel friendly; Inter, Manrope, Roboto, Open Sans are neutral. Use a readable sans-serif for body text unless the style is clearly classic.

Colors — must be readable (WCAG contrast ratio)
- foreground on background ≥ 4.5; mutedForeground on background ≥ 4.5;
- foreground on muted ≥ 4.5; mutedForeground on muted ≥ 4.5;
- primaryForeground on primary ≥ 4.5 (button text);
- primary on background ≥ 3; primary on secondary ≥ 3.
- secondary is a soft tint of primary; muted is close to background; border is subtle.

Layout
- Choose a variant for every section id. Vary the rhythm: avoid the same look in neighbouring sections.
${VARIANT_GUIDE}
- imageStyle: 2-4 English words describing the photo mood, added to every photo search.`;

  const sections = plan.sections.map((s) => `- ${s.id} (${s.type}): ${s.purpose}`).join("\n");

  const human = `Site type: ${SITE_TYPE_NAMES[siteType]}
Audience: ${plan.audience}
Tone: ${plan.tone}
Sections:
${sections}

${briefBlock(brief)}`;

  return [
    ["system", system],
    ["human", human],
  ];
}
