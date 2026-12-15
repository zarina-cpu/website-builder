import type { SiteLocale } from "./locales";
import type { LocalizedText } from "./primitives";
import type { Site } from "./site";
import { uzLatinToCyrillic } from "./translit";

/**
 * Обход всех LocalizedText в сайте. LocalizedText узнаём по форме: объект,
 * у которого все ключи — языки, а значения — строки.
 */
const LOCALE_KEYS = new Set<string>(["ru", "en", "uz", "uz-Cyrl"]);

function isLocalizedText(value: unknown): value is LocalizedText {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return (
    entries.length > 0 && entries.every(([key, v]) => LOCALE_KEYS.has(key) && typeof v === "string")
  );
}

function walk(
  value: unknown,
  path: (string | number)[],
  visit: (text: LocalizedText, path: (string | number)[]) => void,
) {
  if (isLocalizedText(value)) return visit(value, path);
  if (Array.isArray(value)) return value.forEach((item, i) => walk(item, [...path, i], visit));
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) walk(child, [...path, key], visit);
  }
}

export type MissingTranslation = { path: string; locale: SiteLocale };

/** Тексты, у которых нет перевода на какой-то из языков сайта (проверка Reviewer). */
export function findMissingTranslations(site: Site): MissingTranslation[] {
  const missing: MissingTranslation[] = [];
  walk(site, [], (text, path) => {
    for (const locale of site.locales) {
      if (!text[locale]?.trim()) missing.push({ path: path.join("."), locale });
    }
  });
  return missing;
}

/**
 * Заполняет uz-Cyrl транслитерацией из uz во всех текстах (если uz-Cyrl есть среди языков сайта).
 * Возвращает новый объект, исходный не меняется.
 */
export function fillUzCyrl(site: Site): Site {
  if (!site.locales.includes("uz-Cyrl")) return site;
  const copy = structuredClone(site);
  walk(copy, [], (text) => {
    if (text.uz) text["uz-Cyrl"] = uzLatinToCyrillic(text.uz);
  });
  return copy;
}

/** Текст на нужном языке с запасным вариантом (язык сайта по умолчанию, затем любой). */
export function pickText(
  text: LocalizedText | undefined,
  locale: SiteLocale,
  fallback: SiteLocale,
) {
  if (!text) return "";
  return text[locale] ?? text[fallback] ?? Object.values(text)[0] ?? "";
}
