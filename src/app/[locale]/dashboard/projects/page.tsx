import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/dashboard/page-header";
import {
  NewProjectButton,
  ProjectList,
  ProjectListSkeleton,
} from "@/components/projects/project-list";
import { Skeleton } from "@/components/ui/skeleton";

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
        actions={
          <Suspense fallback={<Skeleton className="h-9 w-36" />}>
            <NewProjectButton />
          </Suspense>
        }
      />
      <Suspense fallback={<ProjectListSkeleton />}>
        <ProjectList />
      </Suspense>
    </>
  );
}
