import { z } from "zod";

/**
 * Публичные настройки Supabase (доступны и в браузере).
 * NEXT_PUBLIC_* нужно читать буквально через process.env.X — так Next.js подставляет их в клиентский код.
 */
const publicSchema = z.object({
  url: z.url({ message: "NEXT_PUBLIC_SUPABASE_URL: укажите URL проекта Supabase" }),
  publishableKey: z
    .string({ message: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY не задан" })
    .min(20, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY не задан"),
});

export function getSupabasePublicEnv() {
  const result = publicSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!result.success) {
    throw new Error(
      `Supabase не настроен. Заполните .env.local (см. .env.example):\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
