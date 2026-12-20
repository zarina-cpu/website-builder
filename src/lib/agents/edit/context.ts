import { z } from "zod";

import {
  ICON_NAMES,
  pickText,
  SECTION_VARIANTS,
  sectionSchema,
  type SectionType,
  type Site,
} from "@/lib/site-schema";

/** Сообщение из истории чата (для контекста агентов). */
export type ChatTurn = { role: "user" | "assistant"; content: string };

/** Сколько последних сообщений чата видят агенты. */
export const HISTORY_LIMIT = 10;

/** Оглавление сайта: путь, id, тип, вариант и заголовок каждой секции. */
export function siteOutline(site: Site) {
  return site.pages.flatMap((page, p) =>
    page.sections.map((s, i) => {
      const title = (s.props as { title?: Record<string, string> }).title;
      return {
        path: `/pages/${p}/sections/${i}`,
        id: s.id,
        type: s.type,
        variant: s.variant,
        hidden: s.hidden || undefined,
        title: title ? pickText(title, site.defaultLocale, site.defaultLocale) : undefined,
      };
    }),
  );
}

/**
 * Компактный контекст для Editor (SPEC §4.1): оглавление, полный JSON только нужных
 * секций, тема, meta, brand, меню; схемы полей для новых секций и допустимые варианты.
 */
export function editContext(
  site: Site,
  targetSectionIds: readonly string[],
  newSectionTypes: readonly SectionType[],
) {
  const targets = new Set(targetSectionIds);
  const outline = siteOutline(site);
  const sections = site.pages.flatMap((page, p) =>
    page.sections
      .map((section, i) => ({ path: `/pages/${p}/sections/${i}`, section }))
      .filter(({ section }) => targets.has(section.id)),
  );

  const types = new Set<SectionType>([...newSectionTypes, ...sections.map((s) => s.section.type)]);
  const variants = Object.fromEntries([...types].map((t) => [t, SECTION_VARIANTS[t]]));
  const newSectionSchemas = Object.fromEntries(
    newSectionTypes.map((type) => {
      const option = sectionSchema.options.find((o) => o.shape.type.value === type)!;
      return [type, z.toJSONSchema(option, { io: "input", unrepresentable: "any" })];
    }),
  );

  return {
    locales: site.locales,
    defaultLocale: site.defaultLocale,
    outline,
    sections,
    theme: site.theme,
    meta: site.meta,
    brand: site.brand,
    nav: site.nav,
    variants,
    ...(newSectionTypes.length ? { newSectionSchemas, icons: ICON_NAMES } : {}),
  };
}

/** Секции до и после правки — для проверки моделью. */
export function editDiff(before: Site, after: Site, changedSectionIds: readonly string[]) {
  const ids = new Set(changedSectionIds);
  const pick = (site: Site) => site.pages.flatMap((p) => p.sections.filter((s) => ids.has(s.id)));
  const top = (site: Site) => ({
    theme: site.theme,
    meta: site.meta,
    brand: site.brand,
    nav: site.nav,
  });
  return {
    before: { ...top(before), sections: pick(before) },
    after: { ...top(after), sections: pick(after) },
    outlineAfter: siteOutline(after),
  };
}
