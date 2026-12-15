import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { contrastIssues } from "@/lib/site-schema";

vi.mock("server-only", () => ({}));

const { runPlanner } = await import("./planner");
const { runDesigner } = await import("./designer");
const { validatePlan } = await import("./validate");

/**
 * Настоящий прогон Planner → Designer (npm run ai:try). Тратит несколько запросов к Gemini.
 * Полный результат сохраняется во временный файл — путь печатается в конце.
 */
const input = {
  name: "Кофейня «Тонг»",
  brief:
    "Небольшая кофейня в центре Ташкента. Своя обжарка зёрен, домашняя выпечка, завтраки весь день. " +
    "Работаем с 8:00 до 22:00. Телефон +998 90 123 45 67, Instagram https://instagram.com/tong.coffee.",
  siteType: "landing" as const,
  locales: ["ru", "en", "uz-Cyrl"] as const,
};

describe.skipIf(!process.env.GOOGLE_API_KEY)("live agents (Gemini)", () => {
  it("planner and designer produce a valid plan and design", async () => {
    const locales = [...input.locales];
    let started = Date.now();
    const plan = await runPlanner({ ...input, locales });
    const plannerMs = Date.now() - started;

    expect(validatePlan(plan, input.siteType)).toEqual([]);

    started = Date.now();
    const design = await runDesigner({ ...input, locales, plan });
    const designerMs = Date.now() - started;

    expect(contrastIssues(design.theme.colors)).toEqual([]);
    for (const s of plan.sections) expect(design.variants[s.id]).toBeDefined();

    const file = join(tmpdir(), "ai-website-builder-try.json");
    writeFileSync(file, JSON.stringify({ input, plan, design }, null, 2));

    const hero = plan.sections[0]!;
    console.log(
      [
        `Planner: ${(plannerMs / 1000).toFixed(1)} с, секций: ${plan.sections.length}`,
        `  ${plan.sections.map((s) => `${s.id}:${s.type}`).join(", ")}`,
        `  Бренд: ${JSON.stringify(plan.brand.name)}`,
        hero.type === "hero" ? `  Заголовок: ${JSON.stringify(hero.props.title)}` : "",
        `Designer: ${(designerMs / 1000).toFixed(1)} с — ${design.rationale}`,
        `  Шрифты: ${design.theme.fonts.heading} / ${design.theme.fonts.body}, стиль: ${design.theme.style}`,
        `  Цвета: ${design.theme.colors.primary} на ${design.theme.colors.background}`,
        `Полный ответ: ${file}`,
      ].join("\n"),
    );
  });
});

it.runIf(!process.env.GOOGLE_API_KEY)("needs GOOGLE_API_KEY in .env.local", () => {
  console.log("GOOGLE_API_KEY не задан — живой прогон пропущен.");
});
