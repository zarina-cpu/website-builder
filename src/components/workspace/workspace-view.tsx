"use client";

import { History, MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GitHubExportTarget } from "@/components/integrations/github-export";
import type { ChatMessage } from "@/lib/chat/events";
import type { SiteVersionItem } from "@/lib/db/queries/site-versions";
import type { SiteLocale } from "@/lib/site-schema";
import { cn } from "@/lib/utils";

import { ChatLocked } from "./chat-locked";
import { ChatPanel, type EditApplied } from "./chat-panel";
import { SitePreview } from "./site-preview";
import { VersionHistory } from "./version-history";

type Panel = "chat" | "versions";

/**
 * Превью + правая колонка (на телефоне — под превью): AI-чат и история версий.
 * Общее состояние — какие секции подсветить после правки или отката.
 */
export function WorkspaceView({
  projectId,
  versionId,
  locales,
  defaultLocale,
  hasSite,
  aiEnabled,
  github,
  messages,
  usage,
  versions,
}: {
  projectId: string;
  versionId: string | null;
  locales: SiteLocale[];
  defaultLocale: SiteLocale;
  hasSite: boolean;
  /** AI-чат доступен (Pro или есть кредиты); иначе вместо него — приглашение на тариф. */
  aiEnabled: boolean;
  github: GitHubExportTarget;
  messages: ChatMessage[];
  usage: { used: number; limit: number };
  versions: SiteVersionItem[];
}) {
  const t = useTranslations("Workspace");
  const [panel, setPanel] = useState<Panel>("chat");
  const [lastEdit, setLastEdit] = useState<EditApplied | null>(null);
  const onEdited = useCallback((edit: EditApplied) => setLastEdit(edit), []);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <SitePreview
        projectId={projectId}
        versionId={versionId}
        locales={locales}
        defaultLocale={defaultLocale}
        highlight={lastEdit && { versionId: lastEdit.versionId, ids: lastEdit.changedSectionIds }}
      />
      <div className="bg-background flex h-[32rem] min-h-0 flex-col overflow-hidden rounded-xl border lg:h-[calc(100svh-16rem)] lg:min-h-[560px]">
        <div className="border-b px-3 py-2">
          <Tabs value={panel} onValueChange={(v) => setPanel(v as Panel)}>
            <TabsList className="w-full">
              <TabsTrigger value="chat" className="gap-1.5">
                <MessageSquare />
                {t("chat.title")}
              </TabsTrigger>
              <TabsTrigger value="versions" className="gap-1.5">
                <History />
                {t("versions.title")}
                {versions.length > 0 && (
                  <span className="text-muted-foreground text-xs">{versions.length}</span>
                )}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {/* Чат не размонтируем — иначе потеряется набранный текст и идущий ответ. */}
        {aiEnabled ? (
          <ChatPanel
            projectId={projectId}
            currentVersionId={versionId}
            initialMessages={messages}
            initialUsage={usage}
            hasSite={hasSite}
            github={github}
            onEdited={onEdited}
            className={cn("min-h-0 flex-1 rounded-none border-0", panel !== "chat" && "hidden")}
          />
        ) : (
          <ChatLocked className={cn("min-h-0 flex-1", panel !== "chat" && "hidden")} />
        )}
        {panel === "versions" && (
          <VersionHistory
            projectId={projectId}
            versions={versions}
            currentVersionId={versionId}
            onRestored={onEdited}
            className="flex-1"
          />
        )}
      </div>
    </div>
  );
}
