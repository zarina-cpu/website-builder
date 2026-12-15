import "server-only";

import { getLocale } from "next-intl/server";
import { cache } from "react";

import { auth } from "@/lib/auth/server";
import { ensureProfile } from "@/lib/db/queries/profiles";

/**
 * Текущий пользователь + его профиль в нашей базе (создаётся при первом входе).
 * Возвращает null, если пользователь не вошёл.
 * cache() — один запрос к Auth и базе на весь рендер страницы.
 *
 * Только для Server Components (язык берётся из URL). В Server Actions и
 * Route Handlers язык из URL недоступен — там используйте getSessionUser().
 */
export const getCurrentUser = cache(async () => {
  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user) return null;

  const profile = await ensureProfile({
    id: user.id,
    email: user.email,
    name: user.name,
    locale: await getLocale(),
  });

  return { user, profile };
});

/**
 * Пользователь из сессии — для Server Actions и Route Handlers.
 * Возвращает null, если пользователь не вошёл. Профиль к этому моменту уже создан
 * (его создаёт getCurrentUser при открытии кабинета).
 */
export async function getSessionUser() {
  const { data: session } = await auth.getSession();
  return session?.user ?? null;
}
