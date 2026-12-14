import { FolderKanban } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("projects") };
}

export default async function ProjectsPage() {
  const t = await getTranslations("Dashboard.projects");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      {/* Список проектов и создание — шаг 2.2 */}
      <ComingSoon icon={FolderKanban} title={t("emptyTitle")} text={t("emptyText")} />
    </>
  );
}
