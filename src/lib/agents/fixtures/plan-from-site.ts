import type { Site, SiteLocale } from "@/lib/site-schema";

import type { SitePlan } from "../schemas";

/**
 * Для тестов: план Planner-а из готового сайта-примера (картинки → поисковые запросы,
 * тексты — только на языках авторинга).
 */
export function planFromSite(site: Site, locales: SiteLocale[]): SitePlan {
  const navTargets = new Map(site.nav.items.map((i) => [i.href.slice(1), i.label]));
  const page = site.pages[0]!;
  return {
    brand: { name: pickLocales(site.brand.name, locales) },
    audience: "Locals and tourists who love coffee",
    tone: "warm and friendly",
    meta: {
      title: pickLocales(site.meta.title, locales),
      description: pickLocales(site.meta.description, locales),
    },
    sections: page.sections.map((s) => {
      const label = navTargets.get(s.id);
      return {
        id: s.id,
        type: s.type,
        purpose: `The ${s.type} section`,
        ...(label ? { navLabel: pickLocales(label, locales) } : {}),
        props: convert(s.props, locales),
      };
    }) as SitePlan["sections"],
  };
}

function pickLocales(text: Partial<Record<SiteLocale, string>>, locales: SiteLocale[]) {
  // Если в примере нет нужного языка — берём текст на другом (для заглушек это не важно).
  const any = Object.values(text).find(Boolean) ?? "";
  return Object.fromEntries(locales.map((l) => [l, text[l] ?? any]));
}

function convert(value: unknown, locales: SiteLocale[]): unknown {
  if (Array.isArray(value)) return value.map((v) => convert(v, locales));
  if (!value || typeof value !== "object") return value;
  const obj = value as Record<string, unknown>;
  if (typeof obj.url === "string" && obj.alt) {
    return { query: "coffee shop interior", alt: pickLocales(obj.alt as never, locales) };
  }
  const keys = Object.keys(obj);
  if (keys.length > 0 && keys.every((k) => ["ru", "en", "uz", "uz-Cyrl"].includes(k))) {
    return pickLocales(obj as never, locales);
  }
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, convert(v, locales)]));
}
