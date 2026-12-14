import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabasePublicEnv } from "./env";

/**
 * Клиент Supabase для сервера (Server Components, Server Actions, Route Handlers).
 * Сессия пользователя берётся из cookies, доступ ограничен RLS.
 * Создавайте новый клиент на каждый запрос — не храните его в глобальной переменной.
 *
 * Важно: проверять пользователя через `supabase.auth.getClaims()` (подпись JWT проверяется),
 * а не через getSession().
 */
export async function createClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Вызов из Server Component: там cookies менять нельзя.
          // Это нормально — сессию обновляет src/proxy.ts (шаг 1.2).
        }
      },
    },
  });
}
