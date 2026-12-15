import { fillUzCyrl, siteSchema, type Site, type SiteLocale } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import { portfolioSite } from "@/lib/site-schema/examples/portfolio";

import type { SiteType } from "./schema";

/**
 * Пример сайта для проекта без сгенерированной версии: тип — по проекту, языки —
 * общие у проекта и примера (если общих нет — все языки примера).
 */
export function sampleSite(project: {
  siteType: SiteType;
  locales: readonly SiteLocale[];
  defaultLocale: SiteLocale;
}): Site {
  const example = siteSchema.parse(
    project.siteType === "portfolio" ? portfolioSite : coffeeShopSite,
  );
  const locales = example.locales.filter((l) => project.locales.includes(l));
  if (locales.length > 0) {
    example.locales = locales;
    example.defaultLocale = locales.includes(project.defaultLocale)
      ? project.defaultLocale
      : locales[0]!;
  }
  return fillUzCyrl(example);
}
