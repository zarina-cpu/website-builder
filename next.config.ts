import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { routing } from "./src/i18n/routing";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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
