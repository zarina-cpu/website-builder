import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { EXPORT_TRACING_GLOBS } from "./src/lib/export/tracing";
import { routing } from "./src/i18n/routing";

// Заголовки безопасности для всех маршрутов. SAMEORIGIN, а не DENY: превью сайта в рабочей
// области открывается во фрейме с того же адреса.
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Экспорт сайта (src/lib/export) копирует исходники секций и схемы в проект пользователя —
  // на Vercel они должны лежать рядом с функциями экспорта.
  outputFileTracingIncludes: {
    "/api/**/*": EXPORT_TRACING_GLOBS,
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    // /{locale}/dashboard → первый раздел «Мои проекты» (до proxy.ts, без лишнего рендера).
    return [
      {
        source: `/:locale(${routing.locales.join("|")})/dashboard`,
        destination: "/:locale/dashboard/projects",
        permanent: false,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Подключает src/i18n/request.ts (переводы next-intl).
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
