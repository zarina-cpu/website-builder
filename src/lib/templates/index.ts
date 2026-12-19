import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import {
  fillUzCyrl,
  keepSiteLocales,
  siteSchema,
  type Site,
  type SiteInput,
  type SiteLocale,
} from "@/lib/site-schema";

import { appTemplate } from "./data/app";
import { clinicTemplate } from "./data/clinic";
import { designerTemplate } from "./data/designer";
import { photographerTemplate } from "./data/photographer";
import { repairTemplate } from "./data/repair";
import { TEMPLATE_IDS, type TemplateId } from "./ids";

/**
 * Шаблоны сайтов для бесплатного конструктора: готовые сайты по схеме `siteSchema` на
 * ru / en / uz (uz-Cyrl — транслитерация). Названия и описания — в переводах `Templates.<id>`.
 * Идентификаторы хранятся только в коде: в базе у проекта — готовая версия сайта.
 */
export { TEMPLATE_IDS, type TemplateId } from "./ids";

type TemplateDef = { id: TemplateId; type: Site["type"]; site: SiteInput };

export const TEMPLATES: readonly TemplateDef[] = [
  { id: "coffee", type: "landing", site: coffeeShopSite },
  { id: "app", type: "landing", site: appTemplate },
  { id: "clinic", type: "business", site: clinicTemplate },
  { id: "repair", type: "business", site: repairTemplate },
  { id: "designer", type: "portfolio", site: designerTemplate },
  { id: "photographer", type: "portfolio", site: photographerTemplate },
];

export function isTemplateId(value: unknown): value is TemplateId {
  return (TEMPLATE_IDS as readonly unknown[]).includes(value);
}

function getTemplate(id: TemplateId) {
  return TEMPLATES.find((t) => t.id === id)!;
}

/** Карточка шаблона для галереи: без самого сайта, чтобы не гнать JSON в браузер. */
export type TemplateCard = {
  id: TemplateId;
  type: Site["type"];
  /** Картинка первого экрана (если есть) и главные цвета — для превью карточки. */
  image: string | null;
  colors: { primary: string; accent: string; background: string; foreground: string };
};

export function listTemplateCards(): TemplateCard[] {
  return TEMPLATES.map((t) => {
    const site = siteSchema.parse(t.site);
    const hero = site.pages[0]!.sections.find((s) => s.type === "hero");
    const { primary, accent, background, foreground } = site.theme.colors;
    return {
      id: t.id,
      type: t.type,
      image: hero?.type === "hero" ? (hero.props.image?.url ?? null) : null,
      colors: { primary, accent, background, foreground },
    };
  });
}

/**
 * Сайт нового проекта из шаблона: название бизнеса вместо названия шаблона, языки и основной
 * язык — как выбрал пользователь (uz-Cyrl заполняется транслитерацией из uz до отсева языков).
 */
export function buildTemplateSite(
  id: TemplateId,
  options: { name: string; locales: readonly SiteLocale[]; defaultLocale: SiteLocale },
): Site {
  const site = siteSchema.parse(getTemplate(id).site);
  site.brand.name = { ru: options.name, en: options.name, uz: options.name };
  const filled = fillUzCyrl(site);
  filled.locales = [...options.locales];
  filled.defaultLocale = options.defaultLocale;
  return siteSchema.parse(keepSiteLocales(filled));
}
