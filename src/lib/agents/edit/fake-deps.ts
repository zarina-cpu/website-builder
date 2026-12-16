import type { EditDeps } from "./graph";

/**
 * Только для разработки (GENERATION_FAKE_AI, не в production): чат без Gemini.
 * Вопрос (заканчивается на «?») — ответ текстом; «github» — выгрузка; иначе —
 * текст сообщения становится заголовком первого экрана на всех языках сайта.
 */
export function fakeEditDeps(mode: string): EditDeps {
  const pause = () => new Promise((r) => setTimeout(r, mode === "slow" ? 3000 : 500));
  return {
    route: async ({ message, site }) => {
      await pause();
      if (mode === "fail") throw new Error("Fake router failure");
      const hero = site.pages[0]!.sections[0]!;
      const base = { replyLocale: "ru" as const, newSectionTypes: [], answer: "" };
      if (/github/i.test(message))
        return { ...base, intent: "github_export", targetSectionIds: [] };
      if (message.trim().endsWith("?")) {
        return {
          ...base,
          intent: "answer",
          targetSectionIds: [],
          answer: "Это тестовый ответ без AI.",
        };
      }
      return { ...base, intent: "edit", targetSectionIds: [hero.id] };
    },
    edit: async ({ message, site }) => {
      await pause();
      const locales = [...new Set(site.locales.map((l) => (l === "uz-Cyrl" ? "uz" : l)))];
      const title = Object.fromEntries(locales.map((l) => [l, message.trim().slice(0, 80)]));
      return {
        ops: [
          { op: "replace", path: "/pages/0/sections/0/props/title", value: JSON.stringify(title) },
        ],
        summary: "Поменял заголовок первого экрана (тестовый режим без AI).",
      };
    },
    review: async () => {
      await pause();
      return { done: true, problems: [] };
    },
  };
}
