import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SiteRenderer } from "@/components/site-sections";
import { SITE_LOCALES, siteLocaleSchema, type SiteLocale } from "@/lib/site-schema";
import { buildTemplateSite, isTemplateId } from "@/lib/templates";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Шаблон целиком — кнопка «Посмотреть» в окне «Из шаблона». Раздел /preview закрыт входом
 * (proxy.ts); данных пользователя здесь нет, только сам шаблон. ?lang=<язык сайта>.
 */
export default function TemplatePreviewPage({
  params,
  searchParams,
}: PageProps<"/[locale]/preview/template/[templateId]">) {
  return (
    <Suspense>
      <Preview params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Preview({
  params,
  searchParams,
}: PageProps<"/[locale]/preview/template/[templateId]">) {
  const [{ templateId }, query, uiLocale] = await Promise.all([params, searchParams, getLocale()]);
  if (!isTemplateId(templateId)) notFound();
  const t = await getTranslations("Templates");
  const lang = siteLocaleSchema.safeParse(query.lang);
  const defaultLocale = (SITE_LOCALES as readonly string[]).includes(uiLocale)
    ? (uiLocale as SiteLocale)
    : "ru";
  const site = buildTemplateSite(templateId, {
    name: t(`${templateId}.name`),
    locales: SITE_LOCALES,
    defaultLocale,
  });
  return <SiteRenderer site={site} locale={lang.success ? lang.data : defaultLocale} />;
}
