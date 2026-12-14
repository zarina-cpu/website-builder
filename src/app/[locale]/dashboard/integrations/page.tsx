import { Plug } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { PageHeader } from "@/components/dashboard/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("integrations") };
}

export default async function IntegrationsPage() {
  const t = await getTranslations("Dashboard.integrations");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <ComingSoon icon={Plug} title={t("emptyTitle")} text={t("emptyText")} />
    </>
  );
}
