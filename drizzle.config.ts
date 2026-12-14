import { defineConfig } from "drizzle-kit";

// Миграции: npm run db:generate (создать SQL) → npm run db:migrate (применить).
// Используем прямое (не пулированное) подключение — так требуют миграции.
export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  casing: "snake_case",
  schemaFilter: ["public"],
  dbCredentials: {
    url: (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "").replace(
      /sslmode=(prefer|require|verify-ca)\b/,
      "sslmode=verify-full",
    ),
  },
});
