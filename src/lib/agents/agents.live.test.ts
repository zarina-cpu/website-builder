import { appendFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { createDefaultGenerationGraph } = await import("./generate");
const { checkSite } = await import("./review");
const { withAiUsage, totalAiRequests } = await import("./llm");

/** Выполняет fn и печатает, сколько запросов и токенов Gemini она потратила. */
async function measured<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const usage: Record<string, number> = {};
  const tokens = { input: 0, output: 0 };
  try {
    return await withAiUsage(usage, undefined, fn, tokens);
  } finally {
    report(label, usage, tokens);
  }
}

function report(
  label: string,
  usage: Record<string, number>,
  tokens: { input: number; output: number },
) {
  const line = `ТОКЕНЫ ${label}: вход ${tokens.input}, выход ${tokens.output}, запросов ${totalAiRequests(usage)} (${JSON.stringify(usage)})`;
  console.log(line);
  appendFileSync(join(tmpdir(), "ai-website-builder-tokens.txt"), `${line}\n`);
}

/**
 * Настоящая генерация сайта всеми агентами (npm run ai:try). Тратит несколько
 * запросов к Gemini. Готовый сайт сохраняется во временный файл — путь печатается.
 */
const input = {
  name: "Кофейня «Тонг»",
  brief:
    "Небольшая кофейня в центре Ташкента. Своя обжарка зёрен, домашняя выпечка, завтраки весь день. " +
    "Работаем с 8:00 до 22:00. Телефон +998 90 123 45 67, Instagram https://instagram.com/tong.coffee.",
  siteType: "landing" as const,
  locales: ["ru", "en", "uz-Cyrl"] as ("ru" | "en" | "uz-Cyrl")[],
  defaultLocale: "ru" as const,
};

describe.skipIf(!process.env.GOOGLE_API_KEY)("live generation (Gemini)", () => {
  it("planner → designer → builder → reviewer produce a valid site", async () => {
    const graph = createDefaultGenerationGraph();
    const lines: string[] = [];
    let started = Date.now();
    let final: Record<string, unknown> = {};

    await measured("генерация сайта", async () => {
      for await (const update of await graph.stream({ input }, { streamMode: "updates" })) {
        for (const [node, patch] of Object.entries(update)) {
          lines.push(`${node}: ${((Date.now() - started) / 1000).toFixed(1)} с`);
          started = Date.now();
          final = { ...final, ...(patch as Record<string, unknown>) };
        }
      }
    });

    const file = join(tmpdir(), "ai-website-builder-try.json");
    writeFileSync(file, JSON.stringify(final, null, 2));
    console.log([...lines, `Статус: ${final.status}`, `Результат: ${file}`].join("\n"));

    expect(final.status, String(final.error)).toBe("succeeded");
    const site = final.site as Parameters<typeof checkSite>[0];
    expect(checkSite(site).issues).toEqual([]);
  });
});

describe.skipIf(!process.env.GOOGLE_API_KEY)("live chat edit (Gemini)", () => {
  it("changes the call-to-action title in all languages", async () => {
    const { createDefaultEditGraph } = await import("./edit/agents");
    const { fillUzCyrl, siteSchema } = await import("@/lib/site-schema");
    const { coffeeShopSite } = await import("@/lib/site-schema/examples/coffee-shop");
    const site = fillUzCyrl(siteSchema.parse(coffeeShopSite));

    const state = await measured("правка в чате", () =>
      createDefaultEditGraph().invoke({
        input: {
          site,
          message: "Поменяй заголовок блока с призывом на «Ждём вас каждое утро»",
          history: [],
        },
      }),
    );
    console.log(
      [
        `Статус: ${state.status}`,
        `Ответ: ${state.reply}`,
        `Патч: ${JSON.stringify(state.candidate?.patch)}`,
      ].join("\n"),
    );
    expect(state.status, state.problems.join("\n")).toBe("edited");
    expect(state.candidate?.changedSectionIds).toEqual(["cta"]);
  });
});

it.runIf(!process.env.GOOGLE_API_KEY)("needs GOOGLE_API_KEY in .env.local", () => {
  console.log("GOOGLE_API_KEY не задан — живой прогон пропущен.");
});
