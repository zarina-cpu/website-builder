import { planFromSite } from "@/lib/agents/fixtures/plan-from-site";
import type { Design } from "@/lib/agents/designer";
import type { GenerationDeps } from "@/lib/agents/graph";
import { siteSchema } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import { portfolioSite } from "@/lib/site-schema/examples/portfolio";

/**
 * Только для разработки (GENERATION_FAKE_AI=1, не в production): агенты-заглушки
 * собирают сайт из примеров без запросов к Gemini — чтобы проверять API, кредиты и
 * интерфейс бесплатно. GENERATION_FAKE_AI=fail — генерация падает (проверка возврата кредита),
 * slow — медленная генерация (проверка прогресса).
 */
export function fakeGenerationDeps(mode: string): GenerationDeps {
  // slow — по 5 секунд на шаг, чтобы успеть посмотреть прогресс и перезагрузить страницу.
  const pause = () => new Promise((r) => setTimeout(r, mode === "slow" ? 5000 : 800));
  return {
    planner: async (input) => {
      await pause();
      if (mode === "fail") throw new Error("Fake planner failure");
      const example = siteSchema.parse(
        input.siteType === "portfolio" ? portfolioSite : coffeeShopSite,
      );
      const locales = [...new Set(input.locales.map((l) => (l === "uz-Cyrl" ? "uz" : l)))];
      return planFromSite(example, locales);
    },
    designer: async (input) => {
      await pause();
      const example = siteSchema.parse(
        input.siteType === "portfolio" ? portfolioSite : coffeeShopSite,
      );
      const variants = Object.fromEntries(example.pages[0]!.sections.map((s) => [s.id, s.variant]));
      const design: Design = { rationale: "Fake", imageStyle: "", theme: example.theme, variants };
      return design;
    },
    fixer: async ({ plan }) => plan,
    aiReview: async () => {
      await pause();
      return [];
    },
  };
}

/** Режим заглушек, если он включён и это не production. */
export function fakeAiMode(): string | null {
  const mode = process.env.GENERATION_FAKE_AI?.trim();
  return mode && process.env.NODE_ENV !== "production" ? mode : null;
}
