import { Menu } from "lucide-react";

import type { Site, SiteLocale } from "@/lib/site-schema";

import type { Translate } from "./primitives";

/** Ссылка на версию сайта на другом языке (переключатель в экспортированном сайте). */
export type SiteLanguageLink = {
  locale: SiteLocale;
  label: string;
  href: string;
  current: boolean;
};

/**
 * Шапка сайта: название бизнеса, меню из site.nav и (в экспорте) переключатель языков.
 * Мобильное меню — на <details>, без JavaScript (работает и в экспорте).
 */
export function SiteHeader({
  site,
  t,
  menuLabel,
  languages = [],
}: {
  site: Site;
  t: Translate;
  menuLabel: string;
  /** Пусто — переключателя нет (в превью язык выбирается в панели рабочей области). */
  languages?: SiteLanguageLink[];
}) {
  const items = site.nav.items;
  const firstPage = site.pages[0];

  return (
    <header className="sticky top-0 z-40 border-b border-(--site-border) bg-(--site-bg)/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <a
          href={`#${firstPage?.sections[0]?.id ?? ""}`}
          className="font-(family-name:--site-font-heading) text-xl font-(--site-heading-weight)"
        >
          {t(site.brand.name)}
        </a>
        <div className="flex items-center gap-4 md:gap-8">
          {items.length > 0 && (
            <>
              <nav className="hidden md:block">
                <ul className="flex items-center gap-8 text-sm font-medium">
                  {items.map((item, i) => (
                    <li key={i}>
                      <a href={item.href} className="hover:text-(--site-primary)">
                        {t(item.label)}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
              <details className="group relative md:hidden">
                <summary
                  className="flex size-10 cursor-pointer list-none items-center justify-center rounded-(--site-radius-button) border border-(--site-border) [&::-webkit-details-marker]:hidden"
                  aria-label={menuLabel}
                >
                  <Menu className="size-5" aria-hidden />
                </summary>
                <ul className="absolute right-0 mt-2 w-56 space-y-1 rounded-(--site-radius) border border-(--site-border) bg-(--site-bg) p-2 shadow-(--site-shadow)">
                  {items.map((item, i) => (
                    <li key={i}>
                      <a
                        href={item.href}
                        className="block rounded-(--site-radius-button) px-3 py-2 hover:bg-(--site-muted)"
                      >
                        {t(item.label)}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
          {languages.length > 1 && (
            <ul className="flex items-center gap-1 text-xs font-semibold">
              {languages.map((l) => (
                <li key={l.locale}>
                  <a
                    href={l.href}
                    hrefLang={l.locale}
                    aria-current={l.current ? "page" : undefined}
                    className="block rounded-(--site-radius-button) px-2 py-1 text-(--site-muted-fg) hover:text-(--site-fg) aria-[current=page]:bg-(--site-muted) aria-[current=page]:text-(--site-fg)"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
