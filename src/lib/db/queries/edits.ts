import "server-only";

import { and, eq, isNull, max, sql } from "drizzle-orm";

import { DAILY_CHAT_EDITS } from "@/lib/billing/plans";
import { getDb } from "@/lib/db";
import { dailyUsage, profiles, projects, siteVersions } from "@/lib/db/schema";
import type { Site } from "@/lib/site-schema";

/** Сколько правок через чат сделано сегодня (UTC) и сколько можно. */
export async function getChatEditUsage(userId: string) {
  const [row] = await getDb()
    .select({ plan: profiles.plan, used: dailyUsage.chatEdits })
    .from(profiles)
    .leftJoin(
      dailyUsage,
      and(eq(dailyUsage.userId, profiles.id), eq(dailyUsage.date, sql`current_date`)),
    )
    .where(eq(profiles.id, userId));
  const plan = row?.plan ?? "free";
  return { used: row?.used ?? 0, limit: DAILY_CHAT_EDITS[plan] };
}

export type SaveChatEditResult =
  | { ok: true; versionId: string; versionNumber: number }
  | { ok: false; error: "notFound" | "conflict" | "limit" };

/**
 * Сохраняет правку из чата одной транзакцией (SPEC §4.1, шаг Save):
 * проект блокируется; если за время правки появилась другая версия — conflict
 * (правку нужно повторить на свежем сайте); дневной лимит увеличивается атомарно
 * (сверх лимита — limit); новая версия становится текущей.
 */
export async function saveChatEdit(
  userId: string,
  projectId: string,
  edit: {
    baseVersionId: string | null;
    site: Site;
    patch: unknown;
    changedSectionIds: string[];
    summary: string;
  },
): Promise<SaveChatEditResult> {
  return getDb().transaction(async (tx) => {
    const [project] = await tx
      .select({ currentVersionId: projects.currentVersionId, plan: profiles.plan })
      .from(projects)
      .innerJoin(profiles, eq(profiles.id, projects.userId))
      .where(
        and(eq(projects.id, projectId), eq(projects.userId, userId), isNull(projects.deletedAt)),
      )
      .for("update", { of: projects });
    if (!project) return { ok: false, error: "notFound" } as const;
    if (project.currentVersionId !== edit.baseVersionId) {
      return { ok: false, error: "conflict" } as const;
    }

    const limit = DAILY_CHAT_EDITS[project.plan];
    const counted = await tx
      .insert(dailyUsage)
      .values({ userId, date: sql`current_date`, chatEdits: 1 })
      .onConflictDoUpdate({
        target: [dailyUsage.userId, dailyUsage.date],
        set: { chatEdits: sql`${dailyUsage.chatEdits} + 1` },
        setWhere: sql`${dailyUsage.chatEdits} < ${limit}`,
      })
      .returning({ used: dailyUsage.chatEdits });
    if (counted.length === 0) return { ok: false, error: "limit" } as const;

    const [last] = await tx
      .select({ value: max(siteVersions.versionNumber) })
      .from(siteVersions)
      .where(eq(siteVersions.projectId, projectId));
    const versionNumber = (last?.value ?? 0) + 1;

    const [version] = await tx
      .insert(siteVersions)
      .values({
        projectId,
        userId,
        versionNumber,
        content: edit.site,
        source: "chat_edit",
        patch: edit.patch,
        changedSectionIds: edit.changedSectionIds,
        summary: edit.summary.slice(0, 500),
      })
      .returning({ id: siteVersions.id });

    await tx
      .update(projects)
      .set({ currentVersionId: version!.id, status: "ready" })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

    return { ok: true, versionId: version!.id, versionNumber } as const;
  });
}

export type SaveManualEditResult =
  | { ok: true; versionId: string; versionNumber: number }
  | { ok: false; error: "notFound" | "conflict" };

/**
 * Сохраняет ручную правку из редактора (шаг 9.3): новая версия `source = manual`.
 * Как и у чата, проект блокируется, а если за время правки появилась другая версия —
 * conflict. Дневного лимита нет: ручные правки бесплатны на любом тарифе.
 */
export async function saveManualEdit(
  userId: string,
  projectId: string,
  edit: {
    baseVersionId: string;
    site: Site;
    changedSectionIds: string[];
    summary: string;
  },
): Promise<SaveManualEditResult> {
  return getDb().transaction(async (tx) => {
    const [project] = await tx
      .select({ currentVersionId: projects.currentVersionId })
      .from(projects)
      .where(
        and(eq(projects.id, projectId), eq(projects.userId, userId), isNull(projects.deletedAt)),
      )
      .for("update");
    if (!project) return { ok: false, error: "notFound" } as const;
    if (project.currentVersionId !== edit.baseVersionId) {
      return { ok: false, error: "conflict" } as const;
    }

    const [last] = await tx
      .select({ value: max(siteVersions.versionNumber) })
      .from(siteVersions)
      .where(eq(siteVersions.projectId, projectId));
    const versionNumber = (last?.value ?? 0) + 1;

    const [version] = await tx
      .insert(siteVersions)
      .values({
        projectId,
        userId,
        versionNumber,
        content: edit.site,
        source: "manual",
        changedSectionIds: edit.changedSectionIds,
        summary: edit.summary.slice(0, 500),
      })
      .returning({ id: siteVersions.id });

    await tx
      .update(projects)
      .set({ currentVersionId: version!.id, status: "ready" })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

    return { ok: true, versionId: version!.id, versionNumber } as const;
  });
}
