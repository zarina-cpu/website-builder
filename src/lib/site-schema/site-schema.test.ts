import * as lucide from "lucide-react";
import { describe, expect, it } from "vitest";

import { coffeeShopSite } from "./examples/coffee-shop";
import {
  fillUzCyrl,
  findMissingTranslations,
  hrefSchema,
  ICON_NAMES,
  imageUrlSchema,
  pickText,
  SECTION_TYPES,
  SECTION_VARIANTS,
  siteSchema,
  type SiteInput,
} from "./index";

const clone = () => structuredClone(coffeeShopSite) as SiteInput;

describe("siteSchema", () => {
  it("accepts the example site", () => {
    const result = siteSchema.safeParse(coffeeShopSite);
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
  });

  it("normalizes colors to lowercase", () => {
    const site = siteSchema.parse(coffeeShopSite);
    expect(site.theme.colors.primary).toBe("#7c4a2d");
  });

  it("rejects HTML in texts", () => {
    const site = clone();
    site.meta.title.ru = "Привет <script>alert(1)</script>";
    expect(siteSchema.safeParse(site).success).toBe(false);
  });

  it("rejects unknown section types and variants", () => {
    const site = clone();
    (site.pages[0]!.sections[0] as { variant: string }).variant = "fancy";
    expect(siteSchema.safeParse(site).success).toBe(false);
  });

  it("rejects duplicate ids and a default locale outside locales", () => {
    const dup = clone();
    dup.pages[0]!.sections[1]!.id = "hero";
    expect(siteSchema.safeParse(dup).success).toBe(false);

    const wrongDefault = clone();
    wrongDefault.locales = ["en"];
    expect(siteSchema.safeParse(wrongDefault).success).toBe(false);
  });

  it("allows only safe links", () => {
    for (const ok of ["#menu", "https://t.me/tong", "mailto:hi@tong.uz", "tel:+998901234567"]) {
      expect(hrefSchema.safeParse(ok).success, ok).toBe(true);
    }
    for (const bad of [
      "javascript:alert(1)",
      "http://example.com",
      "/about",
      "data:text/html,x",
      "#Bad Anchor",
    ]) {
      expect(hrefSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it("allows images only from allowed hosts", () => {
    expect(imageUrlSchema.safeParse("https://images.unsplash.com/photo-1").success).toBe(true);
    expect(imageUrlSchema.safeParse("https://evil.example/photo.jpg").success).toBe(false);
    expect(imageUrlSchema.safeParse("http://images.unsplash.com/photo-1").success).toBe(false);
  });

  it("lists every section type with its variants", () => {
    expect(SECTION_TYPES).toContain("hero");
    expect(SECTION_TYPES).toHaveLength(13);
    expect(SECTION_VARIANTS.hero).toEqual(["centered", "split", "image-bg"]);
  });

  it("uses only icons that exist in lucide-react", () => {
    const toPascal = (name: string) =>
      name.replace(/(^|-)([a-z])/g, (_, __, c: string) => c.toUpperCase());
    const missing = ICON_NAMES.filter((name) => !(toPascal(name) in lucide));
    expect(missing).toEqual([]);
  });
});

describe("translations", () => {
  it("finds texts without uz-Cyrl until transliteration fills them", () => {
    const site = siteSchema.parse(coffeeShopSite);
    const missing = findMissingTranslations(site);
    expect(missing.length).toBeGreaterThan(0);
    expect(missing.every((m) => m.locale === "uz-Cyrl")).toBe(true);

    const filled = fillUzCyrl(site);
    expect(findMissingTranslations(filled)).toEqual([]);
    expect(filled.meta.title["uz-Cyrl"]).toBe("Тонг қаҳвахонаси — Тошкент");
    // Исходный объект не изменился.
    expect(site.meta.title["uz-Cyrl"]).toBeUndefined();
  });

  it("picks text with a fallback", () => {
    expect(pickText({ ru: "Привет", en: "Hi" }, "en", "ru")).toBe("Hi");
    expect(pickText({ ru: "Привет" }, "uz", "ru")).toBe("Привет");
    expect(pickText(undefined, "ru", "ru")).toBe("");
  });
});
