import { describe, expect, it, vi } from "vitest";

import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import { siteSchema, type SiteLocale } from "@/lib/site-schema";

import { applyFix, validateFix } from "./builder";
import type { Design } from "./designer";
import { planFromSite } from "./fixtures/plan-from-site";
import {
  createGenerationGraph,
  MAX_FIX_ROUNDS,
  type GenerationDeps,
  type GenerationInput,
} from "./graph";
import { checkSite } from "./review";
import type { ReviewIssue, SitePlan } from "./schemas";

vi.mock("server-only", () => ({}));

const coffee = siteSchema.parse(coffeeShopSite);

function makePlan(locales: SiteLocale[]): SitePlan {
  return planFromSite(coffee, locales);
}

const design: Design = {
  rationale: "Warm",
  imageStyle: "warm light",
  theme: coffee.theme,
  variants: Object.fromEntries(coffee.pages[0]!.sections.map((s) => [s.id, s.variant])),
};

const input: GenerationInput = {
  name: "Tong",
  brief: "Coffee shop",
  siteType: "landing",
  locales: ["ru", "en", "uz-Cyrl"],
  defaultLocale: "ru",
};

const majorIssue: ReviewIssue = {
  target: "hero",
  message: "Russian title has a typo",
  severity: "error",
  source: "ai",
};

function deps(overrides: Partial<GenerationDeps> = {}) {
  const d = {
    planner: vi.fn(async (i: GenerationInput) =>
      makePlan(i.locales.map((l) => (l === "uz-Cyrl" ? "uz" : l))),
    ),
    designer: vi.fn(async () => design),
    fixer: vi.fn(async ({ plan }: { plan: SitePlan }) => {
      const fixed = structuredClone(plan);
      const hero = fixed.sections[0]!;
      if (hero.type === "hero") hero.props.title.ru = "Исправленный заголовок";
      return fixed;
    }),
    aiReview: vi.fn(async (): Promise<ReviewIssue[]> => []),
    ...overrides,
  };
  return d;
}

async function run(d: GenerationDeps, i = input) {
  const graph = createGenerationGraph(d);
  const steps: string[] = [];
  for await (const update of await graph.stream({ input: i }, { streamMode: "updates" })) {
    steps.push(...Object.keys(update));
  }
  const state = await graph.invoke({ input: i });
  return { state, steps };
}

describe("generation graph", () => {
  it("runs planner → designer → builder → reviewer → finalize", async () => {
    const d = deps();
    const { state, steps } = await run(d);
    expect(steps).toEqual(["planner", "designer", "builder", "reviewer", "finalize"]);
    expect(state.status).toBe("succeeded");
    expect(d.fixer).not.toHaveBeenCalled();

    const site = state.site!;
    expect(site.locales).toEqual(["ru", "en", "uz-Cyrl"]);
    // uz-Cyrl — транслитерацией, а сам uz (не язык сайта) убран.
    expect(site.brand.name["uz-Cyrl"]).toBe("Тонг");
    expect(site.brand.name.uz).toBeUndefined();
    expect(site.nav.items.map((n) => n.href)).toEqual(["#about", "#menu", "#reviews", "#contact"]);
    expect(checkSite(site).issues).toEqual([]);
  });

  it("asks the planner for uz when the site needs uz-Cyrl", async () => {
    const d = deps();
    await createGenerationGraph(d).invoke({ input });
    const reviewInput = vi.mocked(d.aiReview).mock.calls[0]![0] as unknown as {
      locales: SiteLocale[];
    };
    expect(reviewInput.locales).toEqual(["ru", "en", "uz"]);
  });

  it("sends AI issues back to the builder and succeeds after the fix", async () => {
    const aiReview = vi
      .fn<GenerationDeps["aiReview"]>()
      .mockResolvedValueOnce([majorIssue])
      .mockResolvedValueOnce([]);
    const d = deps({ aiReview });
    const state = await createGenerationGraph(d).invoke({ input });
    expect(state.status).toBe("succeeded");
    expect(state.fixRounds).toBe(1);
    expect(d.fixer).toHaveBeenCalledTimes(1);
    expect((vi.mocked(d.fixer).mock.calls[0]![0] as { issues: ReviewIssue[] }).issues).toEqual([
      majorIssue,
    ]);
    const hero = state.site!.pages[0]!.sections[0]!;
    expect(hero.type === "hero" && hero.props.title.ru).toBe("Исправленный заголовок");
  });

  it("publishes with warnings when the AI keeps complaining", async () => {
    const d = deps({ aiReview: vi.fn(async () => [majorIssue]) });
    const state = await createGenerationGraph(d).invoke({ input });
    expect(state.status).toBe("succeeded");
    expect(d.fixer).toHaveBeenCalledTimes(MAX_FIX_ROUNDS);
    expect(state.warnings).toContainEqual(majorIssue);
  });

  it("fails on problems that text fixes cannot solve", async () => {
    const pale: Design = structuredClone(design);
    pale.theme.colors.foreground = "#f0f0f0";
    const d = deps({ designer: vi.fn(async () => pale) });
    const state = await createGenerationGraph(d).invoke({ input });
    expect(state.status).toBe("failed");
    expect(state.error).toContain("Contrast");
    expect(d.aiReview).not.toHaveBeenCalled();
  });

  it("uses photos when an image source is available", async () => {
    const resolveImage = vi.fn(async ({ alt }: { alt: Record<string, string> }) => ({
      url: "https://images.unsplash.com/photo-1509042239860-f550ce710b93",
      alt,
    }));
    const state = await createGenerationGraph(deps({ resolveImage })).invoke({ input });
    const hero = state.site!.pages[0]!.sections[0]!;
    expect(hero.variant).toBe("split");
    expect(hero.type === "hero" && hero.props.image?.url).toContain("images.unsplash.com");
    expect(resolveImage.mock.calls[0]![0]).toMatchObject({ style: "warm light" });
  });

  it("builds a site without photos when there is no image source", async () => {
    const state = await createGenerationGraph(deps()).invoke({ input });
    const hero = state.site!.pages[0]!.sections[0]!;
    expect(hero.variant).toBe("centered");
    expect(hero.type === "hero" && hero.props.image).toBeUndefined();
  });

  it("supports a site only in Uzbek Cyrillic", async () => {
    const state = await createGenerationGraph(deps()).invoke({
      input: { ...input, locales: ["uz-Cyrl"], defaultLocale: "uz-Cyrl" },
    });
    expect(state.status).toBe("succeeded");
    expect(state.site!.meta.title).toEqual({ "uz-Cyrl": "Тонг қаҳвахонаси — Тошкент" });
  });
});

describe("builder fixes", () => {
  const plan = makePlan(["ru", "en"]);

  it("replaces only the fixed sections", () => {
    const hero = structuredClone(plan.sections[0]!);
    if (hero.type === "hero") hero.props.title.en = "New";
    const fixed = applyFix(plan, { sections: [hero] });
    expect(fixed.sections).toHaveLength(plan.sections.length);
    expect(fixed.sections[1]).toEqual(plan.sections[1]);
    const first = fixed.sections[0]!;
    expect(first.type === "hero" && first.props.title.en).toBe("New");
  });

  it("rejects sections that were not requested or changed type", () => {
    const about = structuredClone(plan.sections.find((s) => s.id === "about")!);
    const problems = validateFix({ sections: [about] }, plan, new Set(["hero"]));
    expect(problems[0]).toContain("not requested");
  });
});
