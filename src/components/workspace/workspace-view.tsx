"use client";

import { History, MessageSquare, Palette, PencilLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GitHubExportTarget } from "@/components/integrations/github-export";
import type { ChatMessage } from "@/lib/chat/events";
import type { SiteVersionItem } from "@/lib/db/queries/site-versions";
import type { DesignTokens, Site, SiteLocale } from "@/lib/site-schema";
import { cn } from "@/lib/utils";

import { ChatLocked } from "./chat-locked";
import { ChatPanel, type EditApplied } from "./chat-panel";
import { DesignEditor } from "./design-editor";
import { SitePreview } from "./site-preview";
import { TextEditor } from "./text-editor";
import { VersionHistory } from "./version-history";

type Panel = "editor" | "design" | "chat" | "versions";

/**
 * Превью + правая колонка (на телефоне — под превью): AI-чат и история версий.
 * Общее состояние — какие секции подсветить после правки или отката.
 */
export function WorkspaceView({
  projectId,
  versionId,
  site,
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
  /** Сайт для ручного редактора; null — у проекта ещё нет версии (показан пример). */
  site: Site | null;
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
  const [panel, setPanel] = useState<Panel>(site && versionId ? "editor" : "chat");
  const [draftTheme, setDraftTheme] = useState<DesignTokens | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
        draftTheme={panel === "design" ? draftTheme : null}
        editor={panel === "editor" && site ? { selectedId, onPick: setSelectedId } : null}
      />
      <div className="bg-background flex h-[32rem] min-h-0 flex-col overflow-hidden rounded-xl border lg:h-[calc(100svh-16rem)] lg:min-h-[560px]">
        <div className="border-b px-3 py-2">
          <Tabs
            value={panel}
            onValueChange={(v) => {
              setPanel(v as Panel);
              // Несохранённый дизайн не переживает смену вкладки.
              setDraftTheme(null);
            }}
          >
            <TabsList className="w-full">
              {site && versionId && (
                <TabsTrigger value="editor" className="gap-1.5">
                  <PencilLine />
                  {t("editor.title")}
                </TabsTrigger>
              )}
              {site && versionId && (
                <TabsTrigger value="design" className="gap-1.5">
                  <Palette />
                  {t("design.title")}
                </TabsTrigger>
              )}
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
        {panel === "editor" && site && versionId && (
          <TextEditor
            // После сохранения приходит новая версия: черновики сбрасываются.
            key={versionId}
            projectId={projectId}
            versionId={versionId}
            site={site}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onSaved={onEdited}
            className="flex-1"
          />
        )}
        {panel === "design" && site && versionId && (
          <DesignEditor
            key={versionId}
            projectId={projectId}
            versionId={versionId}
            site={site}
            onDraft={setDraftTheme}
            onSaved={onEdited}
            className="flex-1"
          />
        )}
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
