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
 * Используйте в Server Components, Server Actions и Route Handlers
 * перед любым доступом к данным пользователя.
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
