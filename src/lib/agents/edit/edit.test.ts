import { describe, expect, it, vi } from "vitest";

import { fillUzCyrl, siteSchema, type Site } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";

import { applyEdit, decodeOps, pathProblem, type RawPatchOp } from "./apply";
import { editContext } from "./context";
import { createEditGraph, MAX_EDIT_ATTEMPTS, type EditDeps } from "./graph";
import type { RouteResult } from "./schemas";

vi.mock("server-only", () => ({}));

/** Сайт как после генерации: uz-Cyrl получен транслитерацией. */
const site: Site = fillUzCyrl(siteSchema.parse(coffeeShopSite));
const CTA = "/pages/0/sections/6";

const ctaTitle = {
  op: "replace",
  path: `${CTA}/props/title`,
  value: JSON.stringify({ ru: "Ждём вас", en: "We are waiting for you", uz: "Sizni kutamiz" }),
} satisfies RawPatchOp;

function decodeAndApply(raw: RawPatchOp[]) {
  const { ops, problems } = decodeOps(raw);
  expect(problems).toEqual([]);
  return applyEdit(site, ops);
}

describe("edit validation", () => {
  it("allows sections, theme, meta, nav and brand only", () => {
    expect(pathProblem(`${CTA}/props/title/ru`)).toBeNull();
    expect(pathProblem("/theme/colors/primary")).toBeNull();
    expect(pathProblem("/locales/0")).toContain("not allowed");
    expect(pathProblem("/schemaVersion")).toContain("not allowed");
    expect(pathProblem("/pages/0/slug")).toContain("only sections");
    expect(pathProblem(`${CTA}/id`)).toContain("cannot be changed");
    expect(pathProblem(`${CTA}/type`)).toContain("cannot be changed");
    expect(pathProblem(`${CTA}/props/title/uz-Cyrl`)).toContain("uz-Cyrl");
    expect(pathProblem("theme")).toBeTruthy();
  });

  it("rejects bad JSON values, uz-Cyrl values and empty patches", () => {
    expect(decodeOps([]).problems[0]).toContain("empty");
    expect(
      decodeOps([{ op: "replace", path: `${CTA}/variant`, value: '{"ru":' }]).problems[0],
    ).toContain("valid JSON");
    expect(
      decodeOps([{ op: "replace", path: `${CTA}/props/title`, value: '{"uz-Cyrl":"x"}' }]).problems,
    ).toHaveLength(1);
    expect(decodeOps([{ op: "move", path: `${CTA}` }]).problems[0]).toContain("from");
  });

  it("applies a text change, regenerates uz-Cyrl and reports the changed section", () => {
    const result = decodeAndApply([ctaTitle]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const cta = result.site.pages[0]!.sections[6]!;
    expect(cta.type === "cta" && cta.props.title).toEqual({
      ru: "Ждём вас",
      en: "We are waiting for you",
      uz: "Sizni kutamiz",
      "uz-Cyrl": "Сизни кутамиз",
    });
    expect(result.changedSectionIds).toEqual(["cta"]);
    expect(result.themeChanged).toBe(false);
  });

  it("requires every language in new texts", () => {
    const result = decodeAndApply([
      { op: "replace", path: `${CTA}/props/title`, value: JSON.stringify({ ru: "Ждём вас" }) },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems.join("\n")).toMatch(/missing text in "en"/);
  });

  it("catches schema errors, broken anchors, low contrast and moved hero/footer", () => {
    const cases: RawPatchOp[][] = [
      [{ op: "replace", path: `${CTA}/variant`, value: '"nope"' }],
      [{ op: "remove", path: "/pages/0/sections/7" }], // contact — на него ведёт меню
      [{ op: "replace", path: "/theme/colors/foreground", value: '"#fafafa"' }],
      [{ op: "move", from: "/pages/0/sections/0", path: "/pages/0/sections/3" }],
      [{ op: "remove", path: "/pages/0/sections/8" }],
      [{ op: "replace", path: `${CTA}/props/missing`, value: "1" }],
    ];
    for (const raw of cases) {
      const result = decodeAndApply(raw);
      expect(result.ok, JSON.stringify(raw)).toBe(false);
    }
  });

  it("can add a new section with a menu link", () => {
    const pricing = {
      id: "prices",
      type: "pricing",
      variant: "cards",
      props: {
        title: { ru: "Цены", en: "Prices", uz: "Narxlar" },
        plans: [
          {
            name: { ru: "Эспрессо", en: "Espresso", uz: "Espresso" },
            price: { ru: "20 000 сум", en: "20,000 UZS", uz: "20 000 soʻm" },
            features: [{ ru: "Двойной", en: "Double", uz: "Ikkilangan" }],
          },
        ],
      },
    };
    const context = editContext(site, [], ["pricing"]);
    expect(Object.keys(context.newSectionSchemas ?? {})).toEqual(["pricing"]);

    const result = decodeAndApply([
      { op: "add", path: "/pages/0/sections/6", value: JSON.stringify(pricing) },
      {
        op: "add",
        path: "/nav/items/-",
        value: JSON.stringify({
          label: { ru: "Цены", en: "Prices", uz: "Narxlar" },
          href: "#prices",
        }),
      },
    ]);
    if (!result.ok) throw new Error(result.problems.join("\n"));
    expect(result.changedSectionIds).toEqual(["prices"]);
    expect(result.site.nav.items.at(-1)?.label["uz-Cyrl"]).toBe("Нархлар");
  });
});

const route: RouteResult = {
  intent: "edit",
  replyLocale: "ru",
  targetSectionIds: ["cta"],
  newSectionTypes: [],
  answer: "",
};

function deps(overrides: Partial<EditDeps> = {}) {
  return {
    route: vi.fn<EditDeps["route"]>(async () => route),
    edit: vi.fn<EditDeps["edit"]>(async () => ({ ops: [ctaTitle], summary: "Поменял заголовок." })),
    review: vi.fn<EditDeps["review"]>(async () => ({ done: true, problems: [] })),
    ...overrides,
  };
}

const input = { site, message: "Поменяй заголовок призыва на «Ждём вас»", history: [] };

describe("edit graph", () => {
  it("routes, edits, reviews and returns the new site", async () => {
    const d = deps();
    const state = await createEditGraph(d).invoke({ input });
    expect(state.status).toBe("edited");
    expect(state.reply).toBe("Поменял заголовок.");
    expect(state.candidate?.changedSectionIds).toEqual(["cta"]);
    expect(state.candidate?.patch[0]).toMatchObject({ op: "replace", path: `${CTA}/props/title` });
    expect(vi.mocked(d.review).mock.calls[0]![0].changedSectionIds).toEqual(["cta"]);
  });

  it("answers questions without editing", async () => {
    const d = deps({
      route: vi.fn(async () => ({ ...route, intent: "answer" as const, answer: "Это лендинг." })),
    });
    const state = await createEditGraph(d).invoke({ input });
    expect(state.status).toBe("answered");
    expect(state.reply).toBe("Это лендинг.");
    expect(d.edit).not.toHaveBeenCalled();
  });

  it("passes github_export and regenerate through to the caller", async () => {
    for (const intent of ["github_export", "regenerate"] as const) {
      const state = await createEditGraph(
        deps({ route: vi.fn(async () => ({ ...route, intent })) }),
      ).invoke({ input });
      expect(state.status).toBe(intent);
    }
  });

  it("gives the editor its mistakes and accepts the corrected patch", async () => {
    const edit = vi
      .fn<EditDeps["edit"]>()
      .mockResolvedValueOnce({
        ops: [{ op: "replace", path: "/locales/0", value: '"en"' }],
        summary: "x",
      })
      .mockResolvedValueOnce({ ops: [ctaTitle], summary: "Готово." });
    const state = await createEditGraph(deps({ edit })).invoke({ input });
    expect(state.status).toBe("edited");
    expect(edit.mock.calls[1]![0].previous?.problems[0]).toContain("not allowed");
  });

  it("rejects after the last failed attempt", async () => {
    const edit = vi.fn<EditDeps["edit"]>(async () => ({
      ops: [{ op: "remove", path: "/pages/0/sections/0" }],
      summary: "x",
    }));
    const state = await createEditGraph(deps({ edit })).invoke({ input });
    expect(state.status).toBe("rejected");
    expect(edit).toHaveBeenCalledTimes(MAX_EDIT_ATTEMPTS);
    expect(state.problems.join()).toContain("hero");
  });

  it("retries when the reviewer finds problems, then saves with warnings", async () => {
    const review = vi.fn<EditDeps["review"]>(async () => ({
      done: false,
      problems: ["English text changed meaning"],
    }));
    const d = deps({ review });
    const state = await createEditGraph(d).invoke({ input });
    expect(d.edit).toHaveBeenCalledTimes(2);
    expect(vi.mocked(d.edit).mock.calls[1]![0].previous?.problems).toEqual([
      "English text changed meaning",
    ]);
    expect(state.status).toBe("edited");
    expect(state.warnings).toEqual(["English text changed meaning"]);
  });
});

describe("decodeOps with unquoted strings", () => {
  const op = (value: string) => decodeOps([{ op: "replace", path: "/theme/shadow", value }]);

  it("reads a bare word as a string", () => {
    expect(op("strong").ops).toEqual([{ op: "replace", path: "/theme/shadow", value: "strong" }]);
  });

  it("still rejects a broken object", () => {
    expect(op('{"ru": "a').problems).toHaveLength(1);
  });
});
