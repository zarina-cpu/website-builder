import { describe, expect, it } from "vitest";

import { findMissingTranslations } from "@/lib/site-schema";

import { sampleSite } from "./sample-site";

describe("sampleSite", () => {
  it("uses the portfolio example for portfolio projects", () => {
    const site = sampleSite({ siteType: "portfolio", locales: ["en"], defaultLocale: "en" });
    expect(site.type).toBe("portfolio");
    expect(site.locales).toEqual(["en"]);
  });

  it("keeps only the project languages and its default language", () => {
    const site = sampleSite({
      siteType: "landing",
      locales: ["uz-Cyrl", "en"],
      defaultLocale: "uz-Cyrl",
    });
    expect(site.locales).toEqual(["en", "uz-Cyrl"]);
    expect(site.defaultLocale).toBe("uz-Cyrl");
    expect(findMissingTranslations(site)).toEqual([]);
  });

  it("falls back to the example languages when none match", () => {
    const site = sampleSite({ siteType: "portfolio", locales: ["uz"], defaultLocale: "uz" });
    expect(site.locales).toEqual(["en", "ru"]);
    expect(site.defaultLocale).toBe("en");
  });
});
