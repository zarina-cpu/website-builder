import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { appUrl } from "@/lib/seo";

/** /sitemap.xml — только публичные страницы (лендинг, вход, регистрация) на всех языках. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl();
  const pages = [
    { path: "", priority: 1 },
    { path: "/sign-up", priority: 0.6 },
    { path: "/sign-in", priority: 0.3 },
  ];
  return pages.flatMap(({ path, priority }) =>
    routing.locales.map((locale) => ({
      url: `${base}/${locale}${path}`,
      changeFrequency: "monthly" as const,
      priority,
      alternates: {
        languages: Object.fromEntries(routing.locales.map((l) => [l, `${base}/${l}${path}`])),
      },
    })),
  );
}
