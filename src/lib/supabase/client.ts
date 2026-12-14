import { createBrowserClient } from "@supabase/ssr";

import { getSupabasePublicEnv } from "./env";

/**
 * Клиент Supabase для браузера (Client Components).
 * Работает с publishable-ключом и правами текущего пользователя — доступ ограничен RLS.
 * createBrowserClient сам переиспользует один экземпляр.
 */
export function createClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  return createBrowserClient(url, publishableKey);
}
