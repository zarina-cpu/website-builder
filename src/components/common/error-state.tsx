"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

/** Сообщение о непредвиденной ошибке с повтором и кодом для поддержки (digest). */
export function ErrorState({
  error,
  retry,
  action,
}: {
  error: unknown;
  retry: () => void;
  action?: ReactNode;
}) {
  const t = useTranslations("Errors");
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center"
    >
      <span className="bg-destructive/10 text-destructive flex size-12 items-center justify-center rounded-full">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="text-muted-foreground max-w-md">{t("text")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()}>
          <RotateCw />
          {t("retry")}
        </Button>
        {action}
      </div>
      {digest && <p className="text-muted-foreground font-mono text-xs">{t("code", { digest })}</p>}
    </div>
  );
}
