import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/** Живые проверки агентов с настоящим Gemini (тратят запросы): npm run ai:try */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.live.test.ts"],
    environment: "node",
    testTimeout: 300_000,
  },
});
