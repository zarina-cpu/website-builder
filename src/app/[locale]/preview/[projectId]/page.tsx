import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";

import { SiteRenderer } from "@/components/site-sections";
import { SectionHighlight } from "@/components/workspace/section-highlight";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getProject } from "@/lib/db/queries/projects";
import { projectIdSchema } from "@/lib/projects/schema";
import { getProjectSite } from "@/lib/projects/site";
import { siteLocaleSchema } from "@/lib/site-schema";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Сайт проекта целиком, без интерфейса дашборда. Открывается во фрейме рабочей
 * области (Компьютер / Телефон) и в новой вкладке. Только для владельца проекта.
 * ?lang=<язык сайта>. Подсветка секций после правки из чата — сообщением от рабочей области.
 */
export default function ProjectPreviewPage({
  params,
  searchParams,
}: PageProps<"/[locale]/preview/[projectId]">) {
  return (
    <Suspense>
      <Preview params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Preview({ params, searchParams }: PageProps<"/[locale]/preview/[projectId]">) {
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const current = await getCurrentUser();
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }

  const id = projectIdSchema.safeParse(projectId);
  const project = id.success ? await getProject(current.user.id, id.data) : undefined;
  if (!project) notFound();

  const { site } = await getProjectSite(current.user.id, project);
  const lang = siteLocaleSchema.safeParse(query.lang);

  return (
    <>
      <SiteRenderer site={site} locale={lang.success ? lang.data : undefined} />
      <SectionHighlight />
    </>
  );
}
