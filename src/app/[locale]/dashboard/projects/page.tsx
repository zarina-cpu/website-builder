import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/dashboard/page-header";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import { ProjectList, ProjectListSkeleton } from "@/components/projects/project-list";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("projects") };
}

export default async function ProjectsPage() {
  const t = await getTranslations("Dashboard.projects");
  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<CreateProjectDialog />}
      />
      <Suspense fallback={<ProjectListSkeleton />}>
        <ProjectList />
      </Suspense>
    </>
  );
}
