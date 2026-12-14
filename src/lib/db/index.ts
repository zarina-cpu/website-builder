import "server-only";

import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

/**
 * Подключение к Neon Postgres (только сервер).
 * DATABASE_URL — пул соединений Neon (-pooler), для запросов приложения.
 * Миграции идут через DATABASE_URL_UNPOOLED (см. drizzle.config.ts).
 */
function createDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL не задан. Выполните `neon env pull` или заполните .env.local (см. .env.example).",
    );
  }
  const pool = new Pool({ connectionString: withStrictSsl(connectionString) });
  // На Vercel (Fluid compute) корректно закрывает простаивающие соединения.
  attachDatabasePool(pool);
  return drizzle(pool, { schema, casing: "snake_case" });
}

/**
 * Neon выдаёт строку с sslmode=require; pg уже трактует её как verify-full, но предупреждает.
 * Указываем verify-full явно — то же строгое поведение, без предупреждения.
 */
export function withStrictSsl(url: string) {
  return url.replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full");
}

// Один пул на процесс; в dev переживает горячую перезагрузку модулей.
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDb> };

export function getDb() {
  globalForDb.db ??= createDb();
  return globalForDb.db;
}

export type Db = ReturnType<typeof getDb>;
