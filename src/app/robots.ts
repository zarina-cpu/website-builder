import type { MetadataRoute } from "next";

import { appUrl } from "@/lib/seo";

/** /robots.txt — кабинет, превью и API поисковикам не нужны. */
export default function robots(): MetadataRoute.Robots {
  const base = appUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/*/dashboard", "/*/preview", "/*/dev"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
