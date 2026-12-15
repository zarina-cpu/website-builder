import { z } from "zod";

import { siteLocaleSchema } from "./locales";
import { hrefSchema, idSchema, localizedText, TEXT } from "./primitives";
import { sectionSchema } from "./sections";
import { designTokensSchema } from "./theme";

/** Текущая версия формата. Меняем при несовместимых изменениях схемы (+ миграция данных). */
export const SITE_SCHEMA_VERSION = 1;

export const pageSchema = z.object({
  id: idSchema,
  /** Адрес страницы; первая страница сайта — главная. */
  slug: z
    .string()
    .regex(/^[a-z0-9-]{1,40}$/, { error: "Use lowercase latin letters, digits or -" }),
  title: localizedText(TEXT.title),
  sections: z.array(sectionSchema).min(1).max(20),
});

export const siteSchema = z
  .object({
    schemaVersion: z.literal(SITE_SCHEMA_VERSION),
    type: z.enum(["landing", "business", "portfolio"]),
    locales: z.array(siteLocaleSchema).min(1).max(4),
    defaultLocale: siteLocaleSchema,
    /** Название бизнеса — в шапке сайта. */
    brand: z.object({ name: localizedText(60) }),
    meta: z.object({
      title: localizedText(70),
      description: localizedText(160),
    }),
    theme: designTokensSchema,
    nav: z.object({
      items: z.array(z.object({ label: localizedText(TEXT.label), href: hrefSchema })).max(8),
    }),
    pages: z.array(pageSchema).min(1).max(5),
  })
  .superRefine((site, ctx) => {
    if (new Set(site.locales).size !== site.locales.length) {
      ctx.addIssue({ code: "custom", path: ["locales"], message: "Duplicate locales" });
    }
    if (!site.locales.includes(site.defaultLocale)) {
      ctx.addIssue({
        code: "custom",
        path: ["defaultLocale"],
        message: "defaultLocale must be one of locales",
      });
    }

    const slugs = new Set<string>();
    const ids = new Set<string>();
    site.pages.forEach((page, p) => {
      if (slugs.has(page.slug)) {
        ctx.addIssue({
          code: "custom",
          path: ["pages", p, "slug"],
          message: "Duplicate page slug",
        });
      }
      slugs.add(page.slug);

      for (const [path, id] of [
        [["pages", p, "id"], page.id],
        ...page.sections.map((s, i) => [["pages", p, "sections", i, "id"], s.id] as const),
      ] as const) {
        if (ids.has(id)) {
          ctx.addIssue({ code: "custom", path: [...path], message: `Duplicate id "${id}"` });
        }
        ids.add(id);
      }
    });
  });

export type Site = z.infer<typeof siteSchema>;
/** Сайт до проверки (например, ответ агента). */
export type SiteInput = z.input<typeof siteSchema>;
export type Page = Site["pages"][number];
