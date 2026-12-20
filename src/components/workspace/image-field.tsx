"use client";

import { ImageUp, Link2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { replaceImageAction } from "@/app/[locale]/dashboard/workspace/[projectId]/actions";
import type { ImageUploadError } from "@/app/api/images/route";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_IMAGE_BYTES } from "@/lib/images/validate";
import type { TextPath } from "@/lib/site-editor";

import type { EditApplied } from "./chat-panel";

/**
 * Одна картинка секции (шаг 9.5): миниатюра, «Загрузить файл» и «По ссылке». Файл или ссылка
 * уходят на POST /api/images (проверка типа и размера, сохранение в Neon Object Storage),
 * затем адрес подставляется в сайт Server Action-ом — новая версия «ручная правка».
 */
export function ImageField({
  projectId,
  versionId,
  path,
  url,
  label,
  description,
  disabled,
  onReplaced,
}: {
  projectId: string;
  versionId: string;
  path: TextPath;
  url: string;
  label: string;
  /** Описание (alt) на текущем языке — подпись под миниатюрой. */
  description: string;
  /** Нельзя менять, пока есть несохранённые тексты (после замены редактор обновляется). */
  disabled: boolean;
  onReplaced: (edit: EditApplied) => void;
}) {
  const t = useTranslations("Workspace.images");
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");

  async function finish(request: Promise<Response>) {
    setBusy(true);
    try {
      const response = await request;
      const body = (await response.json().catch(() => null)) as {
        url?: string;
        error?: ImageUploadError;
      } | null;
      if (!response.ok || !body?.url) {
        toast.error(
          t(`errors.${body?.error ?? "internal"}`, { max: MAX_IMAGE_BYTES / 1024 / 1024 }),
        );
        return;
      }
      const result = await replaceImageAction({
        projectId,
        baseVersionId: versionId,
        path,
        url: body.url,
      });
      if (!result.ok) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("replaced"));
      setLinkOpen(false);
      setLink("");
      onReplaced({
        versionId: result.data.versionId,
        changedSectionIds: result.data.changedSectionIds,
      });
    } catch {
      toast.error(t("errors.internal"));
    } finally {
      setBusy(false);
    }
  }

  function upload(file: File) {
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(t("errors.tooLarge", { max: MAX_IMAGE_BYTES / 1024 / 1024 }));
      return;
    }
    const form = new FormData();
    form.set("file", file);
    void finish(fetch("/api/images", { method: "POST", body: form }));
  }

  function importLink() {
    void finish(
      fetch("/api/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link.trim() }),
      }),
    );
  }

  const off = disabled || busy;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {/* Картинки сайтов — с внешних хостов, next/image не нужен. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={description}
          className="bg-muted size-14 shrink-0 rounded-md border object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium">{label}</p>
          {description && <p className="text-muted-foreground truncate text-xs">{description}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
        <Button variant="outline" size="sm" disabled={off} onClick={() => fileRef.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <ImageUp />}
          {t("upload")}
        </Button>
        <Button variant="outline" size="sm" disabled={off} onClick={() => setLinkOpen((v) => !v)}>
          <Link2 />
          {t("byLink")}
        </Button>
      </div>
      {linkOpen && (
        <div className="flex gap-2">
          <Input
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={link}
            disabled={off}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && link.trim()) importLink();
            }}
            aria-label={t("linkLabel")}
          />
          <Button size="sm" disabled={off || !link.trim()} onClick={importLink}>
            {t("apply")}
          </Button>
        </div>
      )}
    </div>
  );
}
