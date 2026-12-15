import type { SiteType } from "@/lib/projects/schema";
import {
  fillUzCyrl,
  keepSiteLocales,
  SECTION_VARIANTS,
  SITE_SCHEMA_VERSION,
  type LocalizedText,
  type SiteInput,
  type SiteLocale,
} from "@/lib/site-schema";

import type { Design } from "./designer";
import type { ImageResolver } from "./images";
import type { PlanSection, SitePlan } from "./schemas";

/** Название главной страницы (uz-Cyrl получится транслитерацией). */
const HOME_TITLE: LocalizedText = { ru: "Главная", en: "Home", uz: "Bosh sahifa" };
const MAX_NAV_ITEMS = 8;

/**
 * Builder, первая сборка — без LLM: план (структура и тексты) + дизайн → дерево сайта.
 * Всё детерминированно: варианты из дизайна, меню из navLabel, фото по запросам,
 * uz-Cyrl — транслитерацией. Результат ещё не проверен — это работа Reviewer.
 */
export async function assembleSite({
  plan,
  design,
  siteType,
  locales,
  defaultLocale,
  resolveImage,
}: {
  plan: SitePlan;
  design: Design;
  siteType: SiteType;
  locales: SiteLocale[];
  defaultLocale: SiteLocale;
  resolveImage: ImageResolver;
}): Promise<SiteInput> {
  const sections: AssembledSection[] = [];
  for (const planSection of plan.sections) {
    const section = await buildSection(planSection, design, resolveImage);
    if (section) sections.push(section);
  }

  const nav = plan.sections
    .filter((s) => s.navLabel && sections.some((x) => x.id === s.id))
    .slice(0, MAX_NAV_ITEMS)
    .map((s) => ({ label: s.navLabel!, href: `#${s.id}` }));

  const site = {
    schemaVersion: SITE_SCHEMA_VERSION,
    type: siteType,
    locales,
    defaultLocale: locales.includes(defaultLocale) ? defaultLocale : locales[0]!,
    brand: plan.brand,
    meta: plan.meta,
    theme: design.theme,
    nav: { items: nav },
    pages: [{ id: "page_home", slug: "home", title: HOME_TITLE, sections }],
  };

  // Транслитерация и чистка работают с любым деревом текстов; приводим тип для них.
  type Tree = Parameters<typeof fillUzCyrl>[0];
  return keepSiteLocales(fillUzCyrl(site as unknown as Tree)) as unknown as SiteInput;
}

type AssembledSection = {
  id: string;
  type: PlanSection["type"];
  variant: string;
  props: Record<string, unknown>;
};

async function buildSection(
  planSection: PlanSection,
  design: Design,
  resolveImage: ImageResolver,
): Promise<AssembledSection | null> {
  const props = (await resolveImages(planSection.props, resolveImage, design.imageStyle)) as Record<
    string,
    unknown
  >;
  const allowed = SECTION_VARIANTS[planSection.type] as string[];
  let variant = design.variants[planSection.id];
  if (!variant || !allowed.includes(variant)) variant = allowed[0]!;

  // Без фотографий некоторые варианты выглядят пусто — берём вариант без фото.
  if (planSection.type === "hero" && !props.image && variant !== "centered") variant = "centered";
  if (planSection.type === "gallery" && !(props.images as unknown[] | undefined)?.length) {
    return null; // галерея без фото не нужна
  }

  return { id: planSection.id, type: planSection.type, variant, props };
}

/** Заменяет «заявки на фото» ({ query, alt }) на найденные картинки или убирает их. */
async function resolveImages(
  value: unknown,
  resolveImage: ImageResolver,
  style: string,
): Promise<unknown> {
  if (Array.isArray(value)) {
    const items = await Promise.all(value.map((v) => resolveImages(v, resolveImage, style)));
    return items.filter((v) => v !== MISSING);
  }
  if (!value || typeof value !== "object") return value;

  const obj = value as Record<string, unknown>;
  if (typeof obj.query === "string" && obj.alt && typeof obj.alt === "object") {
    const image = await resolveImage({ query: obj.query, alt: obj.alt as LocalizedText, style });
    return image ?? MISSING;
  }

  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(obj)) {
    const resolved = await resolveImages(child, resolveImage, style);
    if (resolved !== MISSING) result[key] = resolved;
  }
  return result;
}

const MISSING = Symbol("missing image");
