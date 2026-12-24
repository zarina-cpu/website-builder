import "server-only";

import { and, eq, isNull, max } from "drizzle-orm";

import { CHAT_EDIT_COST } from "@/lib/billing/plans";
import { getDb } from "@/lib/db";
import { chargeCredits, splitCharge } from "@/lib/db/queries/credit-ledger";
import { profiles, projects, siteVersions } from "@/lib/db/schema";
import type { Site } from "@/lib/site-schema";

/** Остаток кредитов: столько правок через чат ещё можно сделать. */
export async function getChatCredits(userId: string) {
  const [row] = await getDb()
    .select({ plan: profiles.planCredits, bonus: profiles.bonusCredits })
    .from(profiles)
    .where(eq(profiles.id, userId));
  return { left: Math.floor(((row?.plan ?? 0) + (row?.bonus ?? 0)) / CHAT_EDIT_COST) };
}

export type SaveChatEditResult =
  | { ok: true; versionId: string; versionNumber: number }
  | { ok: false; error: "notFound" | "conflict" | "limit" };

/**
 * Сохраняет правку из чата одной транзакцией (SPEC §4.1, шаг Save):
 * проект блокируется; если за время правки появилась другая версия — conflict
 * (правку нужно повторить на свежем сайте); списывается CHAT_EDIT_COST кредитов
 * (не хватает — limit); новая версия становится текущей.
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
      .select({
        currentVersionId: projects.currentVersionId,
        planCredits: profiles.planCredits,
        bonusCredits: profiles.bonusCredits,
      })
      .from(projects)
      .innerJoin(profiles, eq(profiles.id, projects.userId))
      .where(
        and(eq(projects.id, projectId), eq(projects.userId, userId), isNull(projects.deletedAt)),
      )
      // Блокируем и профиль: два запроса не потратят один кредит дважды.
      .for("update", { of: [projects, profiles] });
    if (!project) return { ok: false, error: "notFound" } as const;
    if (project.currentVersionId !== edit.baseVersionId) {
      return { ok: false, error: "conflict" } as const;
    }

    const charges = splitCharge(project, CHAT_EDIT_COST);
    if (!charges) return { ok: false, error: "limit" } as const;
    await chargeCredits(tx, userId, charges, "chat_edit");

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
