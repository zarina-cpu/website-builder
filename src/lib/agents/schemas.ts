import { z } from "zod";

import type { SiteType } from "@/lib/projects/schema";
import {
  defineSections,
  FONT_NAMES,
  FONTS_WITHOUT_UZ_CYRL,
  idSchema,
  plainText,
  SECTION_TYPES,
  SECTION_VARIANTS,
  TEXT,
  type LocalizedText,
  type SectionType,
  type SiteLocale,
} from "@/lib/site-schema";

/**
 * Схемы ответов агентов (structured output). Строятся под конкретный запрос:
 * тексты обязательны на каждом языке сайта — модель не может «забыть» перевод.
 */

// ---------- Языки ----------

/**
 * Языки, на которых агенты пишут тексты. uz-Cyrl не пишется моделью: он получается
 * транслитерацией из uz (fillUzCyrl), поэтому вместо него просим uz.
 */
export function authoringLocales(locales: readonly SiteLocale[]): SiteLocale[] {
  const result = new Set<SiteLocale>();
  for (const l of locales) result.add(l === "uz-Cyrl" ? "uz" : l);
  return [...result];
}

/** Текст, обязательный на каждом из языков. Для TypeScript — обычный LocalizedText. */
export function requiredText(locales: readonly SiteLocale[]) {
  return (max: number) =>
    z.object(Object.fromEntries(locales.map((l) => [l, plainText(max)]))) as unknown as z.ZodType<
      LocalizedText,
      LocalizedText
    >;
}

// ---------- Planner ----------

/** Картинка в плане: что искать на фотостоке. Реальный URL подставляется при сборке. */
export const imageBriefSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .describe("Short English search query for a stock photo, e.g. 'latte art on wooden table'"),
});

/** Сколько секций разумно для каждого типа сайта (одна страница). */
export const SECTION_COUNT: Record<SiteType, { min: number; max: number }> = {
  landing: { min: 5, max: 9 },
  business: { min: 6, max: 12 },
  portfolio: { min: 5, max: 10 },
};

function planSectionsKit(locales: readonly SiteLocale[]) {
  const text = requiredText(locales);
  return defineSections({
    text,
    image: imageBriefSchema.extend({ alt: text(TEXT.medium) }),
  });
}

type PlanKit = ReturnType<typeof planSectionsKit>;

/** Секция плана: тип, назначение и все тексты. Вариант оформления выбирает Designer. */
export type PlanSection = {
  [T in SectionType]: {
    id: string;
    type: T;
    purpose: string;
    navLabel?: LocalizedText;
    props: z.infer<PlanKit[T]["props"]>;
  };
}[SectionType];

export type SitePlan = {
  brand: { name: LocalizedText };
  audience: string;
  tone: string;
  meta: { title: LocalizedText; description: LocalizedText };
  sections: PlanSection[];
};

/** Одна секция плана любого типа (discriminated union по type). */
export function planSectionSchema(locales: readonly SiteLocale[]) {
  const text = requiredText(locales);
  const kit = planSectionsKit(locales);
  const options = SECTION_TYPES.map((type) =>
    z.object({
      id: idSchema.describe("Unique section id, lowercase, e.g. 'hero', 'services', 'faq'"),
      type: z.literal(type),
      purpose: z.string().trim().min(3).max(200).describe("Why this section is here (English)"),
      navLabel: text(TEXT.label)
        .optional()
        .describe("Menu label if the section should appear in the site navigation"),
      props: kit[type].props,
    }),
  );
  return z.discriminatedUnion(
    "type",
    options as unknown as [(typeof options)[number], ...(typeof options)[number][]],
  ) as unknown as z.ZodType<PlanSection, PlanSection>;
}

export function sitePlanSchema(locales: readonly SiteLocale[], siteType: SiteType) {
  const text = requiredText(locales);
  const { min, max } = SECTION_COUNT[siteType];

  return z.object({
    brand: z.object({ name: text(60) }),
    audience: z.string().trim().min(3).max(300).describe("Target audience (English)"),
    tone: z.string().trim().min(3).max(120).describe("Tone of voice (English)"),
    meta: z.object({ title: text(70), description: text(160) }),
    sections: z.array(planSectionSchema(locales)).min(min).max(max),
  }) as unknown as z.ZodType<SitePlan, SitePlan>;
}

// ---------- Builder (исправления) ----------

/** Замечание Reviewer-а. target — id секции, "brand", "meta" или "site". */
export type ReviewIssue = {
  target: string;
  message: string;
  /** error — нужно исправить; warning — только для журнала. */
  severity: "error" | "warning";
  /** check — проверка кодом, ai — проверка моделью. */
  source: "check" | "ai";
};

export type PlanFix = {
  sections: PlanSection[];
  brand?: SitePlan["brand"];
  meta?: SitePlan["meta"];
};

/** Ответ Builder-а при исправлении: только исправленные части плана. */
export function planFixSchema(locales: readonly SiteLocale[]) {
  const text = requiredText(locales);
  return z.object({
    sections: z.array(planSectionSchema(locales)).max(12),
    brand: z.object({ name: text(60) }).optional(),
    meta: z.object({ title: text(70), description: text(160) }).optional(),
  }) as unknown as z.ZodType<PlanFix, PlanFix>;
}

// ---------- Reviewer (проверка моделью) ----------

export type AiReview = {
  issues: { target: string; problem: string; severity: "major" | "minor" }[];
};

export function aiReviewSchema(targets: string[]) {
  return z.object({
    issues: z
      .array(
        z.object({
          target: z
            .enum(targets as [string, ...string[]])
            .describe("Section id, 'brand' or 'meta'"),
          problem: z
            .string()
            .trim()
            .min(3)
            .max(300)
            .describe("What is wrong and how to fix it (English)"),
          severity: z.enum(["major", "minor"]),
        }),
      )
      .max(12),
  }) as unknown as z.ZodType<AiReview, AiReview>;
}

// ---------- Designer ----------

/** Цвет без преобразования (transform нельзя описать в JSON Schema для модели). */
const agentHex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export type DesignResult = {
  rationale: string;
  imageStyle: string;
  theme: {
    colors: Record<
      | "primary"
      | "primaryForeground"
      | "secondary"
      | "accent"
      | "background"
      | "foreground"
      | "muted"
      | "mutedForeground"
      | "border",
      string
    >;
    fonts: { heading: (typeof FONT_NAMES)[number]; body: (typeof FONT_NAMES)[number] };
    radius: "none" | "sm" | "md" | "lg" | "full";
    spacing: "compact" | "normal" | "airy";
    shadow: "none" | "soft" | "strong";
    style: "minimal" | "bold" | "elegant" | "playful" | "corporate";
  };
  /** id секции → вариант оформления. */
  variants: Record<string, string>;
};

/** Шрифты, которые можно предложить сайту с такими языками. */
export function allowedFonts(locales: readonly SiteLocale[]) {
  return locales.includes("uz-Cyrl")
    ? FONT_NAMES.filter((f) => !FONTS_WITHOUT_UZ_CYRL.includes(f))
    : [...FONT_NAMES];
}

export function designSchema(plan: SitePlan, locales: readonly SiteLocale[]) {
  const font = z.enum(allowedFonts(locales) as [string, ...string[]]);
  const variants = Object.fromEntries(
    plan.sections.map((s) => [
      s.id,
      z.enum(SECTION_VARIANTS[s.type] as [string, ...string[]]).describe(`Variant for ${s.type}`),
    ]),
  );

  return z.object({
    rationale: z.string().trim().min(3).max(300).describe("One sentence: why this style (English)"),
    imageStyle: z
      .string()
      .trim()
      .max(60)
      .describe("2-4 English words added to every photo query, e.g. 'warm natural light'"),
    theme: z.object({
      colors: z.object({
        primary: agentHex.describe("Brand color: buttons, links, accents"),
        primaryForeground: agentHex.describe("Text on primary buttons"),
        secondary: agentHex.describe("Soft tint for icon badges and tags"),
        accent: agentHex,
        background: agentHex,
        foreground: agentHex.describe("Main text color"),
        muted: agentHex.describe("Background of alternating sections"),
        mutedForeground: agentHex.describe("Secondary text color"),
        border: agentHex,
      }),
      fonts: z.object({ heading: font, body: font }),
      radius: z.enum(["none", "sm", "md", "lg", "full"]),
      spacing: z.enum(["compact", "normal", "airy"]),
      shadow: z.enum(["none", "soft", "strong"]),
      style: z.enum(["minimal", "bold", "elegant", "playful", "corporate"]),
    }),
    variants: z.object(variants),
  }) as unknown as z.ZodType<DesignResult, DesignResult>;
}
