"use client";

import { useTranslations } from "next-intl";

import { ErrorState } from "@/components/common/error-state";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Ошибка в разделе кабинета: меню и шапка остаются, можно повторить или уйти в проекты. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("Errors");
  return (
    <ErrorState
      error={error}
      retry={retry}
      action={
        <Button variant="outline" asChild>
          <Link href="/dashboard/projects">{t("projects")}</Link>
        </Button>
      }
    />
  );
}
