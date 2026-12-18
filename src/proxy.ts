import { hasLocale } from "next-intl";
import createIntlMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";

import { routing, type AppLocale } from "./i18n/routing";
import { auth } from "./lib/auth/server";

// Next.js 16: proxy.ts — бывший middleware.ts. Здесь две задачи:
//  1. next-intl — язык в URL (/ → /ru, /en, ...);
//  2. Neon Auth — закрывает /{locale}/dashboard/** и /{locale}/preview/** для неавторизованных
//     (редирект на /{locale}/sign-in) и обновляет сессию.
// Это только первая линия защиты: серверный код всё равно проверяет
// auth.getSession() перед любым доступом к данным.

const intlMiddleware = createIntlMiddleware(routing);

/** Разделы, доступные только после входа (путь после /{locale}). */
const PROTECTED_SECTIONS = ["dashboard", "preview"];

const authMiddlewareByLocale = new Map<AppLocale, ReturnType<typeof auth.middleware>>();
function authMiddlewareFor(locale: AppLocale) {
  let middleware = authMiddlewareByLocale.get(locale);
  if (!middleware) {
    middleware = auth.middleware({ loginUrl: `/${locale}/sign-in` });
    authMiddlewareByLocale.set(locale, middleware);
  }
  return middleware;
}

export default async function proxy(request: NextRequest) {
  const intlResponse = intlMiddleware(request);

  // next-intl перенаправляет (например, /dashboard → /ru/dashboard) — сначала это.
  if (intlResponse.headers.has("location")) return intlResponse;

  const [, locale, section] = request.nextUrl.pathname.split("/");
  if (!hasLocale(routing.locales, locale) || !PROTECTED_SECTIONS.includes(section ?? "")) {
    return intlResponse;
  }

  const authResponse = await authMiddlewareFor(locale)(request);
  // Нет сессии → редирект на вход; OAuth → обмен кода на сессию.
  if (authResponse.headers.has("location")) return authResponse;

  // Доступ разрешён: ответ Neon Auth (обновлённая сессия) + cookie языка от next-intl.
  for (const cookie of intlResponse.headers.getSetCookie()) {
    authResponse.headers.append("Set-Cookie", cookie);
  }
  return authResponse;
}

export const config = {
  // Всё, кроме API, служебных путей Next/Vercel, картинки для соцсетей и файлов с расширением.
  matcher: "/((?!api|_next|_vercel|opengraph-image|.*\\..*).*)",
};
