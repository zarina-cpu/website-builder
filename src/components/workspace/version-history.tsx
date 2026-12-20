"use client";

import {
  Bot,
  Eye,
  History,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { useFormatter, useLocale, useNow, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { restoreVersionAction } from "@/app/[locale]/dashboard/workspace/[projectId]/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SiteVersionItem } from "@/lib/db/queries/site-versions";
import { cn } from "@/lib/utils";

import type { EditApplied } from "./chat-panel";

const SOURCE_ICONS = {
  generation: Bot,
  chat_edit: MessageSquare,
  restore: RotateCcw,
  template: LayoutTemplate,
  manual: Pencil,
} as const;

/**
 * История версий сайта: каждая версия — что изменилось и когда; «Посмотреть» открывает
 * её в новой вкладке, «Вернуть» создаёт новую версию с её содержимым (история не теряется).
 */
export function VersionHistory({
  projectId,
  versions,
  currentVersionId,
  onRestored,
  className,
}: {
  projectId: string;
  versions: SiteVersionItem[];
  currentVersionId: string | null;
  onRestored: (edit: EditApplied) => void;
  className?: string;
}) {
  const t = useTranslations("Workspace.versions");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const appLocale = useLocale();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function restore(version: SiteVersionItem) {
    setPendingId(version.id);
    startTransition(async () => {
      const result = await restoreVersionAction(projectId, version.id);
      setPendingId(null);
      if (!result.ok) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("restored", { number: version.versionNumber }));
      onRestored(result.data);
    });
  }

  if (versions.length === 0) {
    return <div className={cn("text-muted-foreground p-4 text-sm", className)}>{t("empty")}</div>;
  }

  return (
    <ol className={cn("min-h-0 space-y-2 overflow-y-auto p-3", className)}>
      {versions.map((v) => {
        const Icon = SOURCE_ICONS[v.source];
        const current = v.id === currentVersionId;
        const label =
          v.source === "restore"
            ? t("source.restore", { number: v.restoredFromNumber ?? 0 })
            : t(`source.${v.source}`);
        return (
          <li
            key={v.id}
            className={cn(
              "rounded-lg border p-3 text-sm",
              current && "border-primary/40 bg-primary/5",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
                <div className="min-w-0">
                  <p className="font-medium">
                    {t("version", { number: v.versionNumber })}
                    <span className="text-muted-foreground font-normal"> · {label}</span>
                  </p>
                  <time
                    dateTime={v.createdAt}
                    title={format.dateTime(new Date(v.createdAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    className="text-muted-foreground text-xs"
                  >
                    {/* Часы браузера могут отставать от сервера — не пишем «через N секунд». */}
                    {format.relativeTime(
                      new Date(v.createdAt),
                      Math.max(now.getTime(), Date.parse(v.createdAt)),
                    )}
                  </time>
                </div>
              </div>
              {current && <Badge variant="secondary">{t("current")}</Badge>}
            </div>
            {v.summary && <p className="text-muted-foreground mt-2 line-clamp-3">{v.summary}</p>}
            <div className="mt-2 flex gap-1">
              <Button variant="ghost" size="sm" asChild>
                <a
                  href={`/${appLocale}/preview/${projectId}?version=${v.id}`}
                  target="_blank"
                  rel="noopener"
                >
                  <Eye />
                  {t("view")}
                </a>
              </Button>
              {!current && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pendingId !== null}
                  onClick={() => restore(v)}
                >
                  {pendingId === v.id ? <Loader2 className="animate-spin" /> : <History />}
                  {t("restore")}
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
