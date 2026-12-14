import { LayoutTemplate } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("workspace") };
}

/** Рабочая область без выбранного проекта. Сам редактор — /dashboard/workspace/[projectId] (шаг 3.3). */
export default async function WorkspacePage() {
  const t = await getTranslations("Dashboard.workspace");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <ComingSoon
        icon={LayoutTemplate}
        title={t("emptyTitle")}
        text={t("emptyText")}
        action={
          <Button asChild variant="outline" className="mt-2">
            <Link href="/dashboard/projects">{t("toProjects")}</Link>
          </Button>
        }
      />
    </>
  );
}
