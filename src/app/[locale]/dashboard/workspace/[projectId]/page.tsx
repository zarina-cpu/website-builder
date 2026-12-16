import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GenerationPanel } from "@/components/workspace/generation-panel";
import { DownloadZipButton } from "@/components/integrations/download-zip-button";
import { WorkspaceView } from "@/components/workspace/workspace-view";
import { Link, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listChatMessages } from "@/lib/db/queries/chat";
import { getChatEditUsage } from "@/lib/db/queries/edits";
import { getLatestGeneration } from "@/lib/db/queries/generations";
import { getProject } from "@/lib/db/queries/projects";
import { listSiteVersions } from "@/lib/db/queries/site-versions";
import { projectIdSchema } from "@/lib/projects/schema";
import { getProjectSite } from "@/lib/projects/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("workspace") };
}

/**
 * Рабочая область проекта: генерация сайта с прогрессом, живое превью и AI-чат правок.
 * ?generate=1 — сразу запустить генерацию (после создания проекта).
 */
export default function ProjectWorkspacePage({
  params,
  searchParams,
}: PageProps<"/[locale]/dashboard/workspace/[projectId]">) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <ProjectWorkspace params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectWorkspace({
  params,
  searchParams,
}: Pick<PageProps<"/[locale]/dashboard/workspace/[projectId]">, "params" | "searchParams">) {
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const current = await getCurrentUser();
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }

  const id = projectIdSchema.safeParse(projectId);
  // Чужой, удалённый или несуществующий проект — одинаково «не найдено».
  const project = id.success ? await getProject(current.user.id, id.data) : undefined;
  if (!project) notFound();

  const [{ site, isSample }, latest, messages, usage, versions, t] = await Promise.all([
    getProjectSite(current.user.id, project),
    getLatestGeneration(current.user.id, project.id),
    listChatMessages(current.user.id, project.id),
    getChatEditUsage(current.user.id),
    listSiteVersions(current.user.id, project.id),
    getTranslations("Projects"),
  ]);
  const { planCredits, bonusCredits } = current.profile;

  return (
    <>
      <div className="space-y-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/projects">
            <ArrowLeft />
            {t("backToList")}
          </Link>
        </Button>
        <PageHeader
          title={project.name}
          description={project.brief}
          actions={!isSample && <DownloadZipButton projectId={project.id} variant="outline" />}
        />
      </div>
      <GenerationPanel
        projectId={project.id}
        hasSite={!isSample}
        credits={planCredits + bonusCredits}
        latest={latest ? { status: latest.status, currentStep: latest.currentStep } : null}
        autoStart={query.generate === "1"}
      />
      <WorkspaceView
        projectId={project.id}
        versionId={project.currentVersionId}
        locales={site.locales}
        defaultLocale={site.defaultLocale}
        hasSite={!isSample}
        messages={messages}
        usage={usage}
        versions={versions}
      />
    </>
  );
}

function WorkspaceSkeleton() {
  return (
    <>
      <div className="space-y-3">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-[calc(100svh-16rem)] min-h-[560px] w-full rounded-xl" />
        <Skeleton className="hidden h-[calc(100svh-16rem)] min-h-[560px] rounded-xl lg:block" />
      </div>
    </>
  );
}
