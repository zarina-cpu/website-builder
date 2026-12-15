import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import { portfolioSite } from "@/lib/site-schema/examples/portfolio";
import {
  fillUzCyrl,
  SECTION_TYPES,
  SECTION_VARIANTS,
  siteSchema,
  type SiteInput,
} from "@/lib/site-schema";

import { SiteRenderer } from "./site-renderer";

// next/font работает только внутри сборки Next — в тестах подменяем.
vi.mock("next/font/google", () => {
  const font = (opts: { variable: string }) => ({
    variable: opts.variable,
    style: { fontFamily: `'${opts.variable}'` },
  });
  const names = [
    "Inter",
    "Manrope",
    "Montserrat",
    "Roboto",
    "Open_Sans",
    "Rubik",
    "Nunito",
    "Raleway",
    "Unbounded",
    "Playfair_Display",
    "Lora",
    "Merriweather",
    "PT_Serif",
  ];
  return Object.fromEntries(names.map((name) => [name, font]));
});

const examples = { coffee: coffeeShopSite, portfolio: portfolioSite } as Record<string, SiteInput>;

describe("SiteRenderer", () => {
  for (const [name, input] of Object.entries(examples)) {
    const site = fillUzCyrl(siteSchema.parse(input));

    for (const locale of site.locales) {
      it(`renders ${name} in ${locale}`, () => {
        const html = renderToStaticMarkup(<SiteRenderer site={site} locale={locale} />);
        expect(html).toContain(`lang="${locale}"`);
        expect(html).toContain(site.brand.name[locale]);
        for (const section of site.pages[0]!.sections) {
          expect(html).toContain(`data-section-id="${section.id}"`);
        }
        expect(html).not.toMatch(/<script/i);
      });
    }
  }

  it("falls back to the default locale", () => {
    const site = siteSchema.parse(portfolioSite);
    const html = renderToStaticMarkup(<SiteRenderer site={site} locale="uz" />);
    expect(html).toContain('lang="en"');
  });

  it("examples together cover every section type", () => {
    const used = new Set<string>();
    for (const input of Object.values(examples)) {
      for (const page of siteSchema.parse(input).pages) {
        for (const s of page.sections) used.add(s.type);
      }
    }
    expect(SECTION_TYPES.filter((type) => !used.has(type))).toEqual([]);
  });

  it("renders every variant of every section", () => {
    for (const input of Object.values(examples)) {
      const site = siteSchema.parse(input);
      for (const section of site.pages[0]!.sections) {
        for (const variant of SECTION_VARIANTS[section.type] as string[]) {
          const copy = structuredClone(site);
          const target = copy.pages[0]!.sections.find((s) => s.id === section.id)!;
          (target as { variant: string }).variant = variant;
          const html = renderToStaticMarkup(<SiteRenderer site={siteSchema.parse(copy)} />);
          expect(html, `${section.type}:${variant}`).toContain(`data-section-id="${section.id}"`);
        }
      }
    }
  });
});
