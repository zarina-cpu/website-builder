"use client";

import { useTranslations } from "next-intl";

import { ErrorState } from "@/components/common/error-state";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Непредвиденная ошибка на публичных страницах (лендинг, вход, превью). */
export default function LocaleError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("Errors");
  return (
    <main className="flex flex-1 flex-col">
      <ErrorState
        error={error}
        retry={retry}
        action={
          <Button variant="outline" asChild>
            <Link href="/">{t("home")}</Link>
          </Button>
        }
      />
    </main>
  );
}
