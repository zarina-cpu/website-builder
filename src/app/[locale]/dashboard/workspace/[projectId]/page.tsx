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
import { GitHubExportButton } from "@/components/integrations/github-export";
import { WorkspaceView } from "@/components/workspace/workspace-view";
import { Link, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { canUseAi } from "@/lib/billing/access";
import { listChatMessages } from "@/lib/db/queries/chat";
import { getChatEditUsage } from "@/lib/db/queries/edits";
import { closeStaleGenerations, getLatestGeneration } from "@/lib/db/queries/generations";
import { getProfile } from "@/lib/db/queries/profiles";
import { getGitHubConnection } from "@/lib/db/queries/integrations";
import { getProject } from "@/lib/db/queries/projects";
import { listSiteVersions } from "@/lib/db/queries/site-versions";
import { projectIdSchema } from "@/lib/projects/schema";
import { projectSlug } from "@/lib/export/slug";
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

  // До чтения latest: зависший запуск закрывается здесь, и панель покажет «Повторить».
  const closedStale = await closeStaleGenerations(current.user.id, project.id);

  const [{ site, isSample }, latest, messages, usage, versions, connection, t] = await Promise.all([
    getProjectSite(current.user.id, project),
    getLatestGeneration(current.user.id, project.id),
    listChatMessages(current.user.id, project.id),
    getChatEditUsage(current.user.id),
    listSiteVersions(current.user.id, project.id),
    getGitHubConnection(current.user.id),
    getTranslations("Projects"),
  ]);
  // После возврата кредита остаток в current.profile уже устарел — читаем заново.
  const profile = closedStale ? await getProfile(current.user.id) : undefined;
  const { planCredits, bonusCredits } = profile ?? current.profile;
  const github = {
    projectId: project.id,
    defaultRepoName: projectSlug(project.name),
    repoUrl: project.githubRepoUrl,
    login: connection?.login ?? null,
  };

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
          actions={
            !isSample && (
              <div className="flex flex-wrap gap-2">
                <DownloadZipButton projectId={project.id} variant="outline" />
                <GitHubExportButton target={github} />
              </div>
            )
          }
        />
      </div>
      <GenerationPanel
        projectId={project.id}
        hasSite={!isSample}
        credits={planCredits + bonusCredits}
        latest={
          latest
            ? {
                status: latest.status,
                currentStep: latest.currentStep,
                requests: latest.aiRequests,
              }
            : null
        }
        autoStart={query.generate === "1"}
      />
      <WorkspaceView
        projectId={project.id}
        versionId={project.currentVersionId}
        site={isSample ? null : site}
        locales={site.locales}
        defaultLocale={site.defaultLocale}
        hasSite={!isSample}
        aiEnabled={canUseAi(current.profile)}
        messages={messages}
        usage={usage}
        versions={versions}
        github={github}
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
