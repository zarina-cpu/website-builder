import { defineRouting } from "next-intl/routing";

/**
 * Языки интерфейса платформы.
 * uz — узбекский (латиница), uz-Cyrl — узбекский (кириллица).
 * Язык определяется по cookie NEXT_LOCALE, затем по Accept-Language браузера,
 * иначе используется defaultLocale.
 */
export const routing = defineRouting({
  locales: ["ru", "en", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];

/** Названия языков на самих этих языках — для переключателя. */
export const LOCALE_NAMES: Record<AppLocale, string> = {
  ru: "Русский",
  en: "English",
  uz: "Oʻzbekcha",
  "uz-Cyrl": "Ўзбекча",
};
