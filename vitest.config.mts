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
  },
});
