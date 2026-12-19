import { describe, expect, it } from "vitest";

import {
  contrastIssues,
  fillUzCyrl,
  findMissingTranslations,
  FONTS_WITHOUT_UZ_CYRL,
  siteSchema,
} from "@/lib/site-schema";

import {
  buildTemplateSite,
  isTemplateId,
  listTemplateCards,
  TEMPLATES,
  TEMPLATE_IDS,
} from "./index";

describe("site templates", () => {
  it("has 5–6+ templates, two for every site type", () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual([...TEMPLATE_IDS]);
    for (const type of ["landing", "business", "portfolio"] as const) {
      expect(TEMPLATES.filter((t) => t.type === type).length).toBeGreaterThanOrEqual(2);
    }
  });

  describe.each(TEMPLATES.map((t) => [t.id, t] as const))("%s", (_id, template) => {
    const parsed = siteSchema.safeParse(template.site);

    it("passes the site schema and matches its declared type", () => {
      expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
      expect(parsed.data?.type).toBe(template.type);
    });

    it("is fully translated into every site language", () => {
      const site = fillUzCyrl(parsed.data!);
      expect(site.locales).toEqual(["ru", "en", "uz", "uz-Cyrl"]);
      expect(findMissingTranslations(site)).toEqual([]);
    });

    it("has readable colors and fonts with Uzbek Cyrillic", () => {
      const { colors, fonts } = parsed.data!.theme;
      expect(contrastIssues(colors)).toEqual([]);
      expect(FONTS_WITHOUT_UZ_CYRL).not.toContain(fonts.heading);
      expect(FONTS_WITHOUT_UZ_CYRL).not.toContain(fonts.body);
    });

    it("has a hero first, a footer last, and nav links that point at real sections", () => {
      const sections = parsed.data!.pages[0]!.sections;
      expect(sections[0]!.type).toBe("hero");
      expect(sections.at(-1)!.type).toBe("footer");
      const ids = new Set(sections.map((s) => `#${s.id}`));
      for (const item of parsed.data!.nav.items) expect(ids.has(item.href)).toBe(true);
    });
  });
});

describe("buildTemplateSite", () => {
  it("puts the project name in and keeps only the chosen languages", () => {
    const site = buildTemplateSite("clinic", {
      name: "Улыбка",
      locales: ["en", "ru"],
      defaultLocale: "en",
    });
    expect(site.locales).toEqual(["en", "ru"]);
    expect(site.defaultLocale).toBe("en");
    expect(site.brand.name).toEqual({ ru: "Улыбка", en: "Улыбка" });
    expect(findMissingTranslations(site)).toEqual([]);
    expect(JSON.stringify(site)).not.toContain('"uz"');
  });

  it("builds a site only in Uzbek Cyrillic from the Latin source", () => {
    const site = buildTemplateSite("app", {
      name: "Ilova",
      locales: ["uz-Cyrl"],
      defaultLocale: "uz-Cyrl",
    });
    expect(site.locales).toEqual(["uz-Cyrl"]);
    expect(findMissingTranslations(site)).toEqual([]);
    expect(site.brand.name["uz-Cyrl"]).toBe("Илова");
  });

  it("works for every template and language combination", () => {
    for (const id of TEMPLATE_IDS) {
      const site = buildTemplateSite(id, {
        name: "Test",
        locales: ["ru", "en", "uz", "uz-Cyrl"],
        defaultLocale: "ru",
      });
      expect(siteSchema.safeParse(site).success).toBe(true);
    }
  });

  it("lists cards without site content and validates template ids", () => {
    const cards = listTemplateCards();
    expect(cards.map((c) => c.id)).toEqual([...TEMPLATE_IDS]);
    expect(cards.every((c) => !("site" in c))).toBe(true);
    expect(isTemplateId("coffee")).toBe(true);
    expect(isTemplateId("hacker")).toBe(false);
  });
});
