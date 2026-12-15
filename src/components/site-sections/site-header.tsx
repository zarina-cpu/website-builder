import { Menu } from "lucide-react";

import type { Site } from "@/lib/site-schema";

import type { Translate } from "./primitives";

/**
 * Шапка сайта: название бизнеса и меню из site.nav.
 * Мобильное меню — на <details>, без JavaScript (работает и в экспорте).
 */
export function SiteHeader({
  site,
  t,
  menuLabel,
}: {
  site: Site;
  t: Translate;
  menuLabel: string;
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
      </div>
    </header>
  );
}
