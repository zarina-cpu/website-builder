"use client";

import { Download, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ComponentProps } from "react";
import { toast } from "sonner";

import type { ZipExportError } from "@/app/api/export/zip/route";
import { Button } from "@/components/ui/button";

const KNOWN_ERRORS: ZipExportError[] = [
  "unauthorized",
  "invalid",
  "notFound",
  "noSite",
  "rateLimited",
  "internal",
];

/**
 * «Скачать ZIP»: запрашивает архив у /api/export/zip и сохраняет файл. Через fetch,
 * а не обычной ссылкой — чтобы показать понятную ошибку, а не JSON в новой вкладке.
 */
export function DownloadZipButton({
  projectId,
  disabled,
  ...props
}: { projectId: string | null } & Omit<ComponentProps<typeof Button>, "onClick">) {
  const t = useTranslations("Integrations.zip");
  const [pending, setPending] = useState(false);

  async function download() {
    if (!projectId) return;
    setPending(true);
    try {
      const response = await fetch(`/api/export/zip?projectId=${encodeURIComponent(projectId)}`);
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        const code = KNOWN_ERRORS.find((e) => e === body?.error) ?? "internal";
        toast.error(t(`errors.${code}`));
        return;
      }
      const name =
        /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ??
        "website.zip";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success(t("downloaded", { name }));
    } catch {
      toast.error(t("errors.network"));
    } finally {
      setPending(false);
    }
  }

  return (
    <Button {...props} onClick={download} disabled={disabled || pending || !projectId}>
      {pending ? <Loader2 className="animate-spin" /> : <Download />}
      {pending ? t("preparing") : t("cta")}
    </Button>
  );
}
