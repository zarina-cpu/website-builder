import { notFound } from "next/navigation";
import { Suspense } from "react";

import { SiteRenderer } from "@/components/site-sections";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";
import { portfolioSite } from "@/lib/site-schema/examples/portfolio";
import { fillUzCyrl, siteLocaleSchema, siteSchema, type SiteInput } from "@/lib/site-schema";
import { TEMPLATES } from "@/lib/templates";

/**
 * Только для разработки: показать тестовые сайты без базы и AI.
 * /ru/dev/site-preview?site=coffee&lang=uz-Cyrl  ·  ?site=portfolio&lang=ru
 * Шаблоны конструктора: ?site=app|clinic|repair|designer|photographer
 * В production — 404. Настоящее превью проекта — шаг 3.3.
 */
const EXAMPLES: Record<string, SiteInput> = {
  portfolio: portfolioSite,
  ...Object.fromEntries(TEMPLATES.map((t) => [t.id, t.site])),
  coffee: coffeeShopSite,
};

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
  const key = typeof params.site === "string" && params.site in EXAMPLES ? params.site : "coffee";
  const lang = siteLocaleSchema.safeParse(params.lang);
  const site = fillUzCyrl(siteSchema.parse(EXAMPLES[key]!));

  return <SiteRenderer site={site} locale={lang.success ? lang.data : undefined} />;
}
