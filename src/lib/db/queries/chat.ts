import "server-only";

import { and, count, desc, eq, gt, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { chatMessages } from "@/lib/db/schema";

/** Сообщение чата для интерфейса. */
export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  action: "edit" | "github_export" | "answer" | "rejected" | null;
  resultVersionId: string | null;
  createdAt: string;
};

/** Сколько сообщений истории показываем в рабочей области. */
export const CHAT_HISTORY_PAGE = 50;

/** Последние сообщения чата проекта — в хронологическом порядке. */
export async function listChatMessages(
  userId: string,
  projectId: string,
  limit = CHAT_HISTORY_PAGE,
): Promise<ChatMessage[]> {
  const rows = await getDb()
    .select({
      id: chatMessages.id,
      role: chatMessages.role,
      content: chatMessages.content,
      action: chatMessages.action,
      resultVersionId: chatMessages.resultVersionId,
      createdAt: chatMessages.createdAt,
    })
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.projectId, projectId),
        eq(chatMessages.userId, userId),
        sql`${chatMessages.role} <> 'system'`,
      ),
    )
    .orderBy(desc(chatMessages.createdAt))
    .limit(limit);
  return rows.reverse().map(toDto);
}

export async function addChatMessage(
  userId: string,
  projectId: string,
  message: {
    role: "user" | "assistant";
    content: string;
    action?: ChatMessage["action"];
    targetSectionId?: string | null;
    resultVersionId?: string | null;
  },
): Promise<ChatMessage> {
  const [row] = await getDb()
    .insert(chatMessages)
    .values({ userId, projectId, ...message })
    .returning();
  return toDto(row!);
}

/** Сколько сообщений пользователь отправил за последнюю минуту (защита от злоупотреблений). */
export async function countRecentUserMessages(userId: string, seconds = 60) {
  const [row] = await getDb()
    .select({ value: count() })
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.userId, userId),
        eq(chatMessages.role, "user"),
        gt(chatMessages.createdAt, sql`now() - make_interval(secs => ${seconds})`),
      ),
    );
  return row?.value ?? 0;
}

function toDto(row: {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  action: ChatMessage["action"];
  resultVersionId: string | null;
  createdAt: Date;
}): ChatMessage {
  return {
    id: row.id,
    role: row.role === "user" ? "user" : "assistant",
    content: row.content,
    action: row.action,
    resultVersionId: row.resultVersionId,
    createdAt: row.createdAt.toISOString(),
  };
}
