import { ArrowLeft, LayoutTemplate } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getProject } from "@/lib/db/queries/projects";
import { projectIdSchema } from "@/lib/projects/schema";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("workspace") };
}

/** Рабочая область проекта. Пока — заголовок проекта; превью и чат — шаги 3.3 и 5.2. */
export default function ProjectWorkspacePage({
  params,
}: PageProps<"/[locale]/dashboard/workspace/[projectId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
      <ProjectWorkspace params={params} />
    </Suspense>
  );
}

async function ProjectWorkspace({
  params,
}: Pick<PageProps<"/[locale]/dashboard/workspace/[projectId]">, "params">) {
  const { projectId } = await params;
  const current = await getCurrentUser();
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }

  const id = projectIdSchema.safeParse(projectId);
  // Чужой, удалённый или несуществующий проект — одинаково «не найдено».
  const project = id.success ? await getProject(current.user.id, id.data) : undefined;
  if (!project) notFound();

  const t = await getTranslations("Projects");
  return (
    <>
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/projects">
            <ArrowLeft />
            {t("backToList")}
          </Link>
        </Button>
      </div>
      <PageHeader title={project.name} description={project.brief} />
      <ComingSoon
        icon={LayoutTemplate}
        title={t("workspaceSoon.title")}
        text={t("workspaceSoon.text")}
      />
    </>
  );
}
