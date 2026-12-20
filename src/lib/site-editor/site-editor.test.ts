import { describe, expect, it } from "vitest";

import { siteSchema } from "@/lib/site-schema";
import { buildTemplateSite } from "@/lib/templates";

import { applyTextEdits, editableLocales, listTextFields } from ".";

const site = buildTemplateSite("clinic", {
  name: "Клиника",
  locales: ["ru", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
});
const heroTitle = ["pages", 0, "sections", 0, "props", "title"];

describe("editableLocales", () => {
  it("hides uz-Cyrl when uz exists, keeps it when it is the only Uzbek", () => {
    expect(editableLocales({ locales: ["ru", "uz", "uz-Cyrl"] })).toEqual(["ru", "uz"]);
    expect(editableLocales({ locales: ["ru", "uz-Cyrl"] })).toEqual(["ru", "uz-Cyrl"]);
  });
});

describe("listTextFields", () => {
  it("finds texts of a section in document order", () => {
    const fields = listTextFields(site.pages[0]!.sections[0], ["pages", 0, "sections", 0]);
    expect(fields.length).toBeGreaterThan(1);
    expect(fields.map((f) => f.path.join(".")).join()).toContain("props.title");
  });
});

describe("applyTextEdits", () => {
  it("changes one language, re-transliterates uz-Cyrl, does not mutate the source", () => {
    const before = JSON.stringify(site);
    const result = applyTextEdits(site, [
      { path: heroTitle, locale: "uz", value: "  Salom dunyo " },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const title = (
      result.site.pages[0]!.sections[0] as { props: { title: Record<string, string> } }
    ).props.title;
    expect(title.uz).toBe("Salom dunyo");
    expect(title["uz-Cyrl"]).toBe("Салом дунё");
    expect(title.ru).toBe(
      (site.pages[0]!.sections[0] as { props: { title: Record<string, string> } }).props.title.ru,
    );
    expect(JSON.stringify(site)).toBe(before);
    expect(siteSchema.safeParse(result.site).success).toBe(true);
  });

  it("edits brand and meta", () => {
    const result = applyTextEdits(site, [
      { path: ["brand", "name"], locale: "ru", value: "Новая клиника" },
      { path: ["meta", "title"], locale: "ru", value: "Заголовок" },
    ]);
    expect(result.ok && result.site.brand.name.ru).toBe("Новая клиника");
  });

  it("rejects paths outside editable parts and non-text targets", () => {
    for (const path of [
      ["theme", "colors", "primary"],
      ["locales"],
      ["pages", 0, "sections", 0, "type"],
      ["pages", 0, "sections", 99, "props", "title"],
      ["__proto__", "polluted"],
      [],
    ]) {
      const result = applyTextEdits(site, [{ path, locale: "ru", value: "x" }]);
      expect(result, JSON.stringify(path)).toMatchObject({ ok: false, error: "badPath" });
    }
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
  });

  it("rejects derived uz-Cyrl and languages the site does not have", () => {
    expect(
      applyTextEdits(site, [{ path: heroTitle, locale: "uz-Cyrl", value: "x" }]),
    ).toMatchObject({ ok: false, error: "badLocale" });
    expect(applyTextEdits(site, [{ path: heroTitle, locale: "en", value: "x" }])).toMatchObject({
      ok: false,
      error: "badLocale",
    });
  });

  it("rejects empty text, HTML and too long text", () => {
    for (const value of ["   ", "<b>hi</b>", "x".repeat(500)]) {
      const result = applyTextEdits(site, [{ path: heroTitle, locale: "ru", value }]);
      expect(result, value.slice(0, 10)).toMatchObject({ ok: false, error: "invalid" });
    }
  });
});
