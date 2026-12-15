import { notFound } from "next/navigation";
import { Suspense } from "react";

import { SiteRenderer } from "@/components/site-sections";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import { portfolioSite } from "@/lib/site-schema/examples/portfolio";
import { fillUzCyrl, siteLocaleSchema, siteSchema } from "@/lib/site-schema";

/**
 * Только для разработки: показать тестовые сайты без базы и AI.
 * /ru/dev/site-preview?site=coffee&lang=uz-Cyrl  ·  ?site=portfolio&lang=ru
 * В production — 404. Настоящее превью проекта — шаг 3.3.
 */
const EXAMPLES = { coffee: coffeeShopSite, portfolio: portfolioSite };

export default function DevSitePreviewPage({
  searchParams,
}: PageProps<"/[locale]/dev/site-preview">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <Preview searchParams={searchParams} />
    </Suspense>
  );
}

async function Preview({
  searchParams,
}: Pick<PageProps<"/[locale]/dev/site-preview">, "searchParams">) {
  const params = await searchParams;
  const key = params.site === "portfolio" ? "portfolio" : "coffee";
  const lang = siteLocaleSchema.safeParse(params.lang);
  const site = fillUzCyrl(siteSchema.parse(EXAMPLES[key]));

  return <SiteRenderer site={site} locale={lang.success ? lang.data : undefined} />;
}
