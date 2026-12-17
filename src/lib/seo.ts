import { routing } from "@/i18n/routing";

/** Адрес сервиса для ссылок в метаданных, sitemap и robots (без «/» в конце). */
export function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

/** canonical и hreflang-ссылки страницы на всех языках интерфейса. */
export function languageAlternates(locale: string, path: string) {
  const base = appUrl();
  return {
    canonical: `${base}/${locale}${path}`,
    languages: {
      ...Object.fromEntries(routing.locales.map((l) => [l, `${base}/${l}${path}`])),
      "x-default": `${base}/${routing.defaultLocale}${path}`,
    },
  };
}
