import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";

// Next.js 16: proxy.ts — бывший middleware.ts.
// Сейчас только перенаправляет на нужный язык (/ → /ru, /en, ...).
// На шаге 1.2 сюда добавится обновление сессии Supabase и защита /dashboard.
export default createMiddleware(routing);

export const config = {
  // Всё, кроме API, служебных путей Next/Vercel и файлов с расширением.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
