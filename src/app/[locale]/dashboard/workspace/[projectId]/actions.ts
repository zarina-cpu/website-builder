"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { changedSections } from "@/lib/agents/edit/apply";
import { getSessionUser } from "@/lib/auth/current-user";
import { saveManualEdit } from "@/lib/db/queries/edits";
import { getProject } from "@/lib/db/queries/projects";
import { restoreSiteVersion } from "@/lib/db/queries/site-versions";
import { projectIdSchema } from "@/lib/projects/schema";
import { getVersionSite } from "@/lib/projects/site";
import { hitRateLimit } from "@/lib/rate-limit";
import { siteLocaleSchema, SOCIAL_NETWORKS } from "@/lib/site-schema";
import {
  applyImageChange,
  applyLinkEdits,
  applySectionOp,
  applyTextEdits,
  applyThemeChange,
  CATALOG_TYPES,
} from "@/lib/site-editor";

/**
 * Откат версий сайта (SPEC §1.3, §4.1 «Отменить»). Возвращают код ошибки — текст
 * переводит браузер (Workspace.versions.errors.<код>).
 */
export type VersionActionError =
  "unauthorized" | "notFound" | "current" | "conflict" | "noPrevious" | "generic";
export type VersionActionResult =
  | { ok: true; data: { versionId: string; changedSectionIds: string[] } }
  | { ok: false; error: VersionActionError };

const idsSchema = z.object({ projectId: projectIdSchema, versionId: z.uuid() });

/** Вернуть выбранную версию (создаётся новая версия с её содержимым). */
export async function restoreVersionAction(
  projectId: string,
  versionId: string,
): Promise<VersionActionResult> {
  return run(projectId, versionId, (ids) => ({ versionId: ids.versionId }));
}

/** «Отменить» правку из чата: вернуть версию, которая была до неё. */
export async function undoEditAction(
  projectId: string,
  versionId: string,
): Promise<VersionActionResult> {
  return run(projectId, versionId, (ids) => ({ undoOf: ids.versionId }));
}

async function run(
  projectId: string,
  versionId: string,
  target: (ids: { versionId: string }) => { versionId: string } | { undoOf: string },
): Promise<VersionActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const ids = idsSchema.safeParse({ projectId, versionId });
  if (!ids.success) return { ok: false, error: "notFound" };

  try {
    const result = await restoreSiteVersion(user.id, ids.data.projectId, target(ids.data));
    if (!result.ok) return result;
    refresh();
    return {
      ok: true,
      data: { versionId: result.versionId, changedSectionIds: result.changedSectionIds },
    };
  } catch (error) {
    console.error("Version restore failed", error);
    return { ok: false, error: "generic" };
  }
}

/**
 * Ручной редактор текстов (шаг 9.3, SPEC §1.3). Бесплатен на любом тарифе: AI и кредиты не
 * трогает. Сайт читается из базы, правки применяются на сервере и проверяются siteSchema
 * целиком; сохраняется новая версия `source = manual`.
 */
export type SaveTextsError =
  "unauthorized" | "notFound" | "conflict" | "invalid" | "unchanged" | "rateLimited" | "generic";
export type SaveTextsResult =
  | { ok: true; data: { versionId: string; changedSectionIds: string[] } }
  | { ok: false; error: SaveTextsError; path?: string };

const editPathSchema = z
  .array(z.union([z.string().max(40), z.number().int().min(0).max(200)]))
  .max(14);

const saveTextsSchema = z
  .object({
    projectId: projectIdSchema,
    baseVersionId: z.uuid(),
    edits: z
      .array(
        z.object({
          path: editPathSchema,
          locale: siteLocaleSchema,
          value: z.string().max(2000),
        }),
      )
      .max(300),
    /** Контакты и ссылки: email, телефон, соцсети, адреса кнопок (links.ts). */
    links: z
      .array(
        z.object({
          path: editPathSchema,
          value: z.union([
            z.string().max(500),
            z
              .array(z.object({ network: z.enum(SOCIAL_NETWORKS), href: z.string().max(500) }))
              .max(6),
          ]),
        }),
      )
      .max(100)
      .default([]),
  })
  .refine((v) => v.edits.length + v.links.length > 0);

export async function saveTextEditsAction(input: unknown): Promise<SaveTextsResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const parsed = saveTextsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { projectId, baseVersionId, edits, links } = parsed.data;

  try {
    const limit = await hitRateLimit(user.id, "siteEdit");
    if (!limit.ok) return { ok: false, error: "rateLimited" };

    const project = await getProject(user.id, projectId);
    if (!project) return { ok: false, error: "notFound" };
    if (project.currentVersionId !== baseVersionId) return { ok: false, error: "conflict" };
    const before = await getVersionSite(user.id, project, baseVersionId);
    if (!before) return { ok: false, error: "notFound" };

    const texts = applyTextEdits(before, edits);
    if (!texts.ok) return { ok: false, error: "invalid", path: texts.path };
    const result = links.length > 0 ? applyLinkEdits(texts.site, links) : texts;
    if (!result.ok) return { ok: false, error: "invalid", path: result.path };
    const changedSectionIds = changedSections(before, result.site);
    if (JSON.stringify(before) === JSON.stringify(result.site)) {
      return { ok: false, error: "unchanged" };
    }

    const saved = await saveManualEdit(user.id, projectId, {
      baseVersionId,
      site: result.site,
      changedSectionIds,
      summary: "",
    });
    if (!saved.ok) return saved;
    refresh();
    return { ok: true, data: { versionId: saved.versionId, changedSectionIds } };
  } catch (error) {
    console.error("Manual text edit failed", error);
    return { ok: false, error: "generic" };
  }
}

/**
 * Редактор дизайна (шаг 9.4): цвета, шрифты, скругления, отступы, тени, стиль.
 * Сервер заново проверяет тему (формат цветов, контраст, шрифты для узбекской кириллицы).
 */
export type SaveThemeError =
  | "unauthorized"
  | "notFound"
  | "conflict"
  | "invalid"
  | "lowContrast"
  | "fontUnsupported"
  | "unchanged"
  | "rateLimited"
  | "generic";
export type SaveThemeResult =
  | { ok: true; data: { versionId: string; changedSectionIds: string[] } }
  | { ok: false; error: SaveThemeError };

const saveThemeSchema = z.object({
  projectId: projectIdSchema,
  baseVersionId: z.uuid(),
  theme: z.unknown(),
});

export async function saveThemeAction(input: unknown): Promise<SaveThemeResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const parsed = saveThemeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { projectId, baseVersionId, theme } = parsed.data;

  try {
    const limit = await hitRateLimit(user.id, "siteEdit");
    if (!limit.ok) return { ok: false, error: "rateLimited" };

    const project = await getProject(user.id, projectId);
    if (!project) return { ok: false, error: "notFound" };
    if (project.currentVersionId !== baseVersionId) return { ok: false, error: "conflict" };
    const before = await getVersionSite(user.id, project, baseVersionId);
    if (!before) return { ok: false, error: "notFound" };

    const result = applyThemeChange(before, theme);
    if (!result.ok) return { ok: false, error: result.error };
    if (JSON.stringify(before.theme) === JSON.stringify(result.site.theme)) {
      return { ok: false, error: "unchanged" };
    }

    // Дизайн касается всего сайта сразу: отдельных секций для подсветки нет.
    const saved = await saveManualEdit(user.id, projectId, {
      baseVersionId,
      site: result.site,
      changedSectionIds: [],
      summary: "",
    });
    if (!saved.ok) return saved;
    refresh();
    return { ok: true, data: { versionId: saved.versionId, changedSectionIds: [] } };
  } catch (error) {
    console.error("Manual theme edit failed", error);
    return { ok: false, error: "generic" };
  }
}

/**
 * Замена картинки (шаг 9.5): новый адрес уже загружен через POST /api/images (или это адрес
 * Unsplash/хранилища). Сервер проверяет хост и путь, меняет url и сохраняет версию `manual`.
 */
export type ReplaceImageError =
  "unauthorized" | "notFound" | "conflict" | "invalid" | "rateLimited" | "generic";
export type ReplaceImageResult =
  | { ok: true; data: { versionId: string; changedSectionIds: string[] } }
  | { ok: false; error: ReplaceImageError };

const replaceImageSchema = z.object({
  projectId: projectIdSchema,
  baseVersionId: z.uuid(),
  path: z.array(z.union([z.string().max(40), z.number().int().min(0).max(200)])).max(14),
  url: z.string().max(1000),
});

export async function replaceImageAction(input: unknown): Promise<ReplaceImageResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const parsed = replaceImageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { projectId, baseVersionId, path, url } = parsed.data;

  try {
    const limit = await hitRateLimit(user.id, "siteEdit");
    if (!limit.ok) return { ok: false, error: "rateLimited" };

    const project = await getProject(user.id, projectId);
    if (!project) return { ok: false, error: "notFound" };
    if (project.currentVersionId !== baseVersionId) return { ok: false, error: "conflict" };
    const before = await getVersionSite(user.id, project, baseVersionId);
    if (!before) return { ok: false, error: "notFound" };

    const result = applyImageChange(before, path, url);
    if (!result.ok) return { ok: false, error: "invalid" };
    const changedSectionIds = changedSections(before, result.site);

    const saved = await saveManualEdit(user.id, projectId, {
      baseVersionId,
      site: result.site,
      changedSectionIds,
      summary: "",
    });
    if (!saved.ok) return saved;
    refresh();
    return { ok: true, data: { versionId: saved.versionId, changedSectionIds } };
  } catch (error) {
    console.error("Image replace failed", error);
    return { ok: false, error: "generic" };
  }
}

/**
 * Структура сайта (шаг 9.6): показать / скрыть, переставить, добавить из каталога, удалить секцию.
 * Правила (hero первым, footer последним, лимит 20 секций) — в `applySectionOp()`.
 */
export type SectionActionError =
  | "unauthorized"
  | "notFound"
  | "conflict"
  | "invalid"
  | "locked"
  | "exists"
  | "limit"
  | "rateLimited"
  | "generic";
export type SectionActionResult =
  | { ok: true; data: { versionId: string; sectionId: string; changedSectionIds: string[] } }
  | { ok: false; error: SectionActionError };

const sectionIdSchema = z.string().regex(/^[a-z][a-z0-9_-]{1,40}$/);
const sectionOpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("toggle"), sectionId: sectionIdSchema, hidden: z.boolean() }),
  z.object({
    op: z.literal("move"),
    sectionId: sectionIdSchema,
    direction: z.enum(["up", "down"]),
  }),
  z.object({
    op: z.literal("add"),
    type: z.enum(CATALOG_TYPES as [string, ...string[]]),
    afterSectionId: sectionIdSchema.optional(),
  }),
  z.object({ op: z.literal("remove"), sectionId: sectionIdSchema }),
]);

export async function sectionOpAction(input: unknown): Promise<SectionActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const parsed = z
    .object({ projectId: projectIdSchema, baseVersionId: z.uuid(), op: sectionOpSchema })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { projectId, baseVersionId, op } = parsed.data;

  try {
    const limit = await hitRateLimit(user.id, "siteEdit");
    if (!limit.ok) return { ok: false, error: "rateLimited" };

    const project = await getProject(user.id, projectId);
    if (!project) return { ok: false, error: "notFound" };
    if (project.currentVersionId !== baseVersionId) return { ok: false, error: "conflict" };
    const before = await getVersionSite(user.id, project, baseVersionId);
    if (!before) return { ok: false, error: "notFound" };

    const result = applySectionOp(before, op as Parameters<typeof applySectionOp>[1]);
    if (!result.ok) return { ok: false, error: result.error };
    // Подсветка — только у добавленной / показанной секции; перестановка и удаление её не требуют.
    const changedSectionIds =
      op.op === "remove" || (op.op === "toggle" && op.hidden) ? [] : [result.sectionId];

    const saved = await saveManualEdit(user.id, projectId, {
      baseVersionId,
      site: result.site,
      changedSectionIds,
      summary: "",
    });
    if (!saved.ok) return saved;
    refresh();
    return {
      ok: true,
      data: { versionId: saved.versionId, sectionId: result.sectionId, changedSectionIds },
    };
  } catch (error) {
    console.error("Section operation failed", error);
    return { ok: false, error: "generic" };
  }
}
