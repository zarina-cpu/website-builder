import "server-only";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { getSupabasePublicEnv } from "./env";

/**
 * Админ-клиент Supabase с СЕКРЕТНЫМ ключом: обходит RLS.
 * Только для доверенного серверного кода, который сам проверяет права:
 * webhook Stripe, начисление кредитов, служебные операции.
 * Никогда не используйте его для запросов «от имени пользователя».
 */
export function createAdminClient() {
  const { url } = getSupabasePublicEnv();
  const secretKey = z
    .string({ message: "SUPABASE_SECRET_KEY не задан в .env.local" })
    .min(20, "SUPABASE_SECRET_KEY не задан в .env.local")
    .parse(process.env.SUPABASE_SECRET_KEY);

  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
