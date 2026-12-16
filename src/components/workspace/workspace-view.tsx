"use client";

import { useCallback, useState } from "react";

import type { ChatMessage } from "@/lib/chat/events";
import type { SiteLocale } from "@/lib/site-schema";

import { ChatPanel, type EditApplied } from "./chat-panel";
import { SitePreview } from "./site-preview";

/**
 * Превью + AI-чат рядом (на телефоне — друг под другом). Общее состояние —
 * какие секции подсветить после правки из чата.
 */
export function WorkspaceView({
  projectId,
  versionId,
  locales,
  defaultLocale,
  hasSite,
  messages,
  usage,
}: {
  projectId: string;
  versionId: string | null;
  locales: SiteLocale[];
  defaultLocale: SiteLocale;
  hasSite: boolean;
  messages: ChatMessage[];
  usage: { used: number; limit: number };
}) {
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
      <ChatPanel
        projectId={projectId}
        initialMessages={messages}
        initialUsage={usage}
        hasSite={hasSite}
        onEdited={onEdited}
        className="h-[32rem] lg:h-[calc(100svh-16rem)] lg:min-h-[560px]"
      />
    </div>
  );
}
