import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Suspense } from "react";

import { SiteRenderer } from "@/components/site-sections";
import { SITE_FONTS } from "@/components/site-sections/fonts";
import { SectionHighlight } from "@/components/workspace/section-highlight";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getProject } from "@/lib/db/queries/projects";
import { projectIdSchema } from "@/lib/projects/schema";
import { getProjectSite, getVersionSite } from "@/lib/projects/site";
import { FONT_NAMES, siteLocaleSchema } from "@/lib/site-schema";

/** Имя шрифта → font-family: рабочая область показывает выбранный шрифт до сохранения. */
const FONT_FAMILIES = Object.fromEntries(
  FONT_NAMES.map((name) => [name, SITE_FONTS[name].style.fontFamily]),
);

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Сайт проекта целиком, без интерфейса дашборда. Открывается во фрейме рабочей
 * области (Компьютер / Телефон) и в новой вкладке. Только для владельца проекта.
 * ?lang=<язык сайта>, ?version=<id> — прошлая версия из истории (с плашкой сверху). Подсветка секций после правки из чата — сообщением от рабочей области.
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

  const versionId = z.uuid().safeParse(query.version);
  const viewingVersion =
    versionId.success && versionId.data !== project.currentVersionId ? versionId.data : null;
  const site = viewingVersion
    ? await getVersionSite(current.user.id, project, viewingVersion)
    : (await getProjectSite(current.user.id, project)).site;
  if (!site) notFound();
  const lang = siteLocaleSchema.safeParse(query.lang);
  const t = viewingVersion ? await getTranslations("Workspace.versions") : null;

  return (
    <>
      {t && (
        <p className="sticky top-0 z-50 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
          {t("viewingOld")}
        </p>
      )}
      <SiteRenderer site={site} locale={lang.success ? lang.data : undefined} />
      <SectionHighlight fontFamilies={FONT_FAMILIES} />
    </>
  );
}
