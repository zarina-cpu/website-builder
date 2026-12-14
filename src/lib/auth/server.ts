import "server-only";

import { createNeonAuth } from "@neon/auth/next/server";

/**
 * Neon Auth (Managed Better Auth) — сервер.
 * Страницы входа, API-обработчик и защита маршрутов подключаются на шаге 1.2.
 * Пользователя на сервере проверять так:
 *   const { data: session } = await auth.getSession(); if (!session?.user) …
 */
function requireEnv(name: "NEON_AUTH_BASE_URL" | "NEON_AUTH_COOKIE_SECRET") {
  const value = process.env[name];
  if (!value) throw new Error(`${name} не задан в .env.local (см. .env.example).`);
  return value;
}

export const auth = createNeonAuth({
  baseUrl: requireEnv("NEON_AUTH_BASE_URL"),
  cookies: { secret: requireEnv("NEON_AUTH_COOKIE_SECRET") },
});
