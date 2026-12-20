import { describe, expect, it } from "vitest";

import { SECTION_TYPES, siteSchema } from "@/lib/site-schema";
import { buildTemplateSite } from "@/lib/templates";

import { applySectionOp, CATALOG_TYPES, defaultSection } from "./sections";

const make = (locales: ("ru" | "en" | "uz" | "uz-Cyrl")[] = ["ru", "uz", "uz-Cyrl"]) =>
  buildTemplateSite("clinic", { name: "Клиника", locales, defaultLocale: locales[0]! });
const site = make();
const ids = (s: typeof site) => s.pages[0]!.sections.map((x) => x.id);
const middle = site.pages[0]!.sections[1]!.id;

describe("catalog", () => {
  it("has a default section for every type that passes the schema, in all locales", () => {
    expect(CATALOG_TYPES).toEqual(SECTION_TYPES);
    for (const locales of [["ru"], ["ru", "en", "uz", "uz-Cyrl"], ["uz-Cyrl"]] as const) {
      const base = make([...locales]);
      for (const type of SECTION_TYPES) {
        const copy = structuredClone(base);
        const page = copy.pages[0]!;
        page.sections = page.sections.filter((s) => s.type !== type);
        const result = applySectionOp(copy, { op: "add", type });
        expect(result.ok, `${type} ${locales}`).toBe(true);
        if (result.ok) expect(siteSchema.safeParse(result.site).success).toBe(true);
      }
    }
    expect(defaultSection("faq", "faq_1", "x").type).toBe("faq");
  });
});

describe("applySectionOp", () => {
  it("hides and shows a section without losing it", () => {
    const hidden = applySectionOp(site, { op: "toggle", sectionId: middle, hidden: true });
    expect(hidden.ok && hidden.site.pages[0]!.sections[1]!.hidden).toBe(true);
    if (!hidden.ok) return;
    const shown = applySectionOp(hidden.site, { op: "toggle", sectionId: middle, hidden: false });
    expect(shown.ok && "hidden" in shown.site.pages[0]!.sections[1]!).toBe(false);
  });

  it("moves sections but never past the hero or the footer", () => {
    const down = applySectionOp(site, { op: "move", sectionId: middle, direction: "down" });
    expect(down.ok && ids(down.site)[2]).toBe(middle);
    expect(applySectionOp(site, { op: "move", sectionId: middle, direction: "up" })).toEqual({
      ok: false,
      error: "locked",
    });
    const all = ids(site);
    const lastMiddle = all[all.length - 2]!;
    expect(applySectionOp(site, { op: "move", sectionId: lastMiddle, direction: "down" })).toEqual({
      ok: false,
      error: "locked",
    });
    const hero = all[0]!;
    expect(applySectionOp(site, { op: "move", sectionId: hero, direction: "down" })).toEqual({
      ok: false,
      error: "locked",
    });
  });

  it("adds after the chosen section with a unique id, defaults to before the footer", () => {
    const a = applySectionOp(site, { op: "add", type: "faq", afterSectionId: middle });
    expect(a.ok && ids(a.site).indexOf(a.sectionId)).toBe(2);
    const b = applySectionOp(site, { op: "add", type: "faq" });
    expect(b.ok && ids(b.site).at(-2)).toBe(b.ok && b.sectionId);
    if (!a.ok) return;
    const c = applySectionOp(a.site, { op: "add", type: "faq" });
    expect(c.ok && new Set(ids(c.site)).size).toBe(c.ok && ids(c.site).length);
  });

  it("does not add a second hero or footer, nor exceed the limit", () => {
    expect(applySectionOp(site, { op: "add", type: "hero" })).toEqual({
      ok: false,
      error: "exists",
    });
    expect(applySectionOp(site, { op: "add", type: "footer" })).toEqual({
      ok: false,
      error: "exists",
    });
    let current = site;
    for (let i = 0; i < 30; i++) {
      const r = applySectionOp(current, { op: "add", type: "cta" });
      if (!r.ok) {
        expect(r.error).toBe("limit");
        expect(current.pages[0]!.sections.length).toBe(20);
        return;
      }
      current = r.site;
    }
    throw new Error("limit was never reached");
  });

  it("removes ordinary sections only", () => {
    const removed = applySectionOp(site, { op: "remove", sectionId: middle });
    expect(removed.ok && ids(removed.site)).not.toContain(middle);
    expect(applySectionOp(site, { op: "remove", sectionId: ids(site)[0]! })).toEqual({
      ok: false,
      error: "locked",
    });
    expect(applySectionOp(site, { op: "remove", sectionId: "nope" })).toEqual({
      ok: false,
      error: "notFound",
    });
  });
});
