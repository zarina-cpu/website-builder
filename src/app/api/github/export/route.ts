import { z } from "zod";

import { getSessionUser } from "@/lib/auth/current-user";
import { hitRateLimit, rateLimitedResponse } from "@/lib/rate-limit";
import { getGitHubToken } from "@/lib/db/queries/integrations";
import { getProject, setProjectRepoUrl } from "@/lib/db/queries/projects";
import { buildExportProject } from "@/lib/export";
import { exportToGitHub, parseRepoUrl, repoNameSchema } from "@/lib/github/export";
import { openGitHubClient } from "@/lib/github/github-client";
import { GitHubExportError, type GitHubExportErrorCode } from "@/lib/github/repo-client";
import { projectIdSchema } from "@/lib/projects/schema";
import { getProjectSite } from "@/lib/projects/site";
import { pickText } from "@/lib/site-schema";

export const maxDuration = 60;

const bodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("create"),
    projectId: projectIdSchema,
    repoName: repoNameSchema,
    private: z.boolean(),
  }),
  z.object({ mode: z.literal("update"), projectId: projectIdSchema }),
]);

/** Ответ: { repoUrl, created } или { error: <код> }. */
export type GitHubExportResponse =
  { repoUrl: string; created: boolean } | { error: GitHubExportErrorCode };

/**
 * POST /api/github/export — выгрузка текущей версии сайта в GitHub (SPEC §5.3).
 * Вызывается только после подтверждения пользователя в диалоге (имя, видимость).
 * create — новый репозиторий; update — новый коммит в уже выгруженный репозиторий.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return error("unauthorized", 401);
  const limit = await hitRateLimit(user.id, "githubExport");
  if (!limit.ok) return rateLimitedResponse(limit.retryAfterSeconds);

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return error("invalid", 400);

  const project = await getProject(user.id, body.data.projectId);
  if (!project) return error("notFound", 404);

  const { site, isSample } = await getProjectSite(user.id, project);
  if (isSample) return error("noSite", 409);

  const token = await getGitHubToken(user.id).catch(() => null);
  if (!token) return error("notConnected", 409);

  const existing = parseRepoUrl(project.githubRepoUrl);
  if (body.data.mode === "update" && !existing) return error("repoMissing", 409);

  const { slug, files } = await buildExportProject({ site, name: project.name });
  const description = pickText(site.meta.title, site.defaultLocale, site.defaultLocale)
    .replace(/\s+/g, " ")
    .slice(0, 300);

  let client;
  try {
    client = await openGitHubClient(token);
    const result = await exportToGitHub({
      client,
      files,
      ...(body.data.mode === "update"
        ? { update: existing! }
        : {
            create: {
              name: body.data.repoName,
              private: body.data.private,
              description,
              // Имя по умолчанию занято — пробуем name-2… Имя, введённое вручную, не меняем.
              autoSuffix: body.data.repoName === slug,
            },
          }),
    });
    await setProjectRepoUrl(user.id, project.id, result.repo.url);
    console.info("GitHub export", {
      project: project.id,
      via: result.via,
      created: result.created,
    });
    return Response.json({
      repoUrl: result.repo.url,
      created: result.created,
    } satisfies GitHubExportResponse);
  } catch (cause) {
    if (cause instanceof GitHubExportError) {
      console.warn("GitHub export failed", project.id, cause.code, cause.message);
      const status = cause.code === "unauthorized" ? 401 : cause.code === "rateLimited" ? 429 : 409;
      // Токен отозван в GitHub — пользователь подключит GitHub заново.
      return error(cause.code === "unauthorized" ? "notConnected" : cause.code, status);
    }
    console.error("GitHub export failed", project.id, cause);
    return error("unavailable", 502);
  } finally {
    await client?.close().catch(() => {});
  }
}

function error(code: GitHubExportErrorCode, status: number) {
  return Response.json({ error: code } satisfies GitHubExportResponse, { status });
}
