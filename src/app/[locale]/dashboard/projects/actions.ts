"use server";

import { refresh } from "next/cache";

import { getSessionUser } from "@/lib/auth/current-user";
import { ensureProfile } from "@/lib/db/queries/profiles";
import { countProjects, createProject, softDeleteProject } from "@/lib/db/queries/projects";
import {
  createProjectSchema,
  MAX_PROJECTS_PER_USER,
  projectIdSchema,
  type CreateProjectInput,
} from "@/lib/projects/schema";

/**
 * Серверные действия раздела «Мои проекты».
 * Возвращают код ошибки, а не текст: язык интерфейса в Server Actions недоступен,
 * сообщение переводит браузер (Projects.errors.<код>).
 */
export type ActionError = "unauthorized" | "invalid" | "tooMany" | "notFound" | "generic";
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
