// Проверка подключения к Gemini: npm run ai:check
// Делает по одному короткому запросу к каждой модели (smart и fast) со structured output.
// Ключ берётся из .env.local (GOOGLE_API_KEY) и никуда не выводится.
import { ChatGoogle } from "@langchain/google/node";
import { z } from "zod";

import DEFAULT_MODELS from "../src/lib/agents/models.json" with { type: "json" };

const ENV_OVERRIDE = { smart: "GEMINI_MODEL_SMART", fast: "GEMINI_MODEL_FAST" };

const apiKey = process.env.GOOGLE_API_KEY?.trim();
if (!apiKey) {
  console.error("✗ GOOGLE_API_KEY не задан.");
  console.error("  Получите ключ на https://aistudio.google.com/apikey и добавьте в .env.local:");
  console.error("  GOOGLE_API_KEY=ваш_ключ");
  process.exit(1);
}

const schema = z.object({
  ru: z.string().min(1).describe("Russian"),
  en: z.string().min(1).describe("English"),
  uz: z.string().min(1).describe("Uzbek, Latin script (oʻ, gʻ with U+02BB)"),
});

let failed = false;
for (const tier of /** @type {const} */ (["smart", "fast"])) {
  const model = process.env[ENV_OVERRIDE[tier]]?.trim() || DEFAULT_MODELS[tier];
  const started = Date.now();
  try {
    const llm = new ChatGoogle({ model, apiKey, maxRetries: 1, reasoningEffort: "low" });
    const raw = await llm
      .withStructuredOutput(schema, { name: "slogan" })
      .invoke("Write a 3-6 word slogan for a coffee shop in Tashkent in each language.");
    const result = schema.parse(raw);
    console.log(`✓ ${tier} (${model}) — ${Date.now() - started} мс`);
    for (const [lang, text] of Object.entries(result)) console.log(`    ${lang}: ${text}`);
  } catch (error) {
    failed = true;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`✗ ${tier} (${model}): ${message.replaceAll(apiKey, "***").slice(0, 400)}`);
    if (/api key|API_KEY|permission|401|403/i.test(message)) {
      console.error("  Похоже, ключ неверный или у него нет доступа к Gemini API.");
    } else if (/not found|404/i.test(message)) {
      console.error(`  Модель «${model}» недоступна. Задайте другую в ${ENV_OVERRIDE[tier]}.`);
    }
  }
}
process.exit(failed ? 1 : 0);
