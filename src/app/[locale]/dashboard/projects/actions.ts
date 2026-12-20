"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";

import { getSessionUser } from "@/lib/auth/current-user";
import { canUseAi } from "@/lib/billing/access";
import { ensureProfile, getProfile } from "@/lib/db/queries/profiles";
import {
  countProjects,
  createProject,
  createProjectFromTemplate,
  softDeleteProject,
} from "@/lib/db/queries/projects";
import {
  createFromTemplateSchema,
  createProjectSchema,
  MAX_PROJECTS_PER_USER,
  projectIdSchema,
  type CreateFromTemplateInput,
  type CreateProjectInput,
} from "@/lib/projects/schema";
import { buildTemplateSite, TEMPLATES } from "@/lib/templates";

/**
 * Серверные действия раздела «Мои проекты».
 * Возвращают код ошибки, а не текст: язык интерфейса в Server Actions недоступен,
 * сообщение переводит браузер (Projects.errors.<код>).
 */
export type ActionError =
  "unauthorized" | "invalid" | "tooMany" | "notFound" | "aiRequired" | "generic";
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ActionError };

export async function createProjectAction(
  input: CreateProjectInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  try {
    // Профиль обычно уже есть; на всякий случай создаём (нужен для связи user_id).
    await ensureProfile({
      id: user.id,
      email: user.email,
      name: user.name,
      locale: parsed.data.defaultLocale,
    });
    // Проект «под AI» — только Pro или с кредитами: без AI он остался бы пустым, без сайта.
    // Бесплатно сайт создаётся из шаблона (createProjectFromTemplateAction).
    const profile = await getProfile(user.id);
    if (!profile || !canUseAi(profile)) return { ok: false, error: "aiRequired" };
    if ((await countProjects(user.id)) >= MAX_PROJECTS_PER_USER) {
      return { ok: false, error: "tooMany" };
    }
    const created = await createProject(user.id, parsed.data);
    if (!created) return { ok: false, error: "generic" };
    refresh();
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error("createProjectAction failed", error);
    return { ok: false, error: "generic" };
  }
}

/** Бесплатный конструктор: проект сразу с сайтом из шаблона, без AI и без кредитов. */
export async function createProjectFromTemplateAction(
  input: CreateFromTemplateInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const parsed = createFromTemplateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { name, templateId, defaultLocale, locales } = parsed.data;

  try {
    await ensureProfile({ id: user.id, email: user.email, name: user.name, locale: defaultLocale });
    if ((await countProjects(user.id)) >= MAX_PROJECTS_PER_USER) {
      return { ok: false, error: "tooMany" };
    }
    const template = TEMPLATES.find((t) => t.id === templateId)!;
    const site = buildTemplateSite(templateId, { name, locales, defaultLocale });
    // Описание проекта — описание шаблона на основном языке сайта.
    const t = await getTranslations({ locale: defaultLocale, namespace: "Templates" });
    const created = await createProjectFromTemplate(
      user.id,
      {
        name,
        siteType: template.type,
        brief: t(`${templateId}.description`),
        locales,
        defaultLocale,
      },
      site,
    );
    if (!created) return { ok: false, error: "generic" };
    refresh();
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error("createProjectFromTemplateAction failed", error);
    return { ok: false, error: "generic" };
  }
}

export async function deleteProjectAction(projectId: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const id = projectIdSchema.safeParse(projectId);
  if (!id.success) return { ok: false, error: "notFound" };

  try {
    const deleted = await softDeleteProject(user.id, id.data);
    if (!deleted) return { ok: false, error: "notFound" };
    refresh();
    return { ok: true, data: undefined };
  } catch (error) {
    console.error("deleteProjectAction failed", error);
    return { ok: false, error: "generic" };
  }
}
