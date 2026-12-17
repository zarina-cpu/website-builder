import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Живые вызовы Gemini — только по команде npm run ai:try.
    exclude: ["src/**/*.live.test.ts"],
    environment: "node",
    // npm run test:coverage → отчёт в coverage/ (запросы к базе проверяются вживую, не здесь).
    coverage: {
      provider: "v8",
      include: ["src/lib/**", "src/app/api/**"],
      exclude: ["**/*.test.*", "**/*.live.test.*"],
      reporter: ["text-summary", "html"],
    },
  },
});
