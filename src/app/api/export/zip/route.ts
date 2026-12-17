import { connection } from "next/server";

import { getSessionUser } from "@/lib/auth/current-user";
import { hitRateLimit, rateLimitedResponse } from "@/lib/rate-limit";
import { getProject } from "@/lib/db/queries/projects";
import { buildExportProject } from "@/lib/export";
import { zipProject } from "@/lib/export/zip";
import { projectIdSchema } from "@/lib/projects/schema";
import { getProjectSite } from "@/lib/projects/site";

/** Коды ошибок — переводит браузер (Integrations.zip.errors.<код>). */
export type ZipExportError =
  "unauthorized" | "invalid" | "notFound" | "noSite" | "rateLimited" | "internal";

/**
 * GET /api/export/zip?projectId= — текущая версия сайта как проект Next.js + Tailwind
 * в ZIP-архиве (SPEC §5.2). Только владелец; пока сайт не сгенерирован — 409 noSite.
 * Ошибки — JSON { error }.
 */
export async function GET(request: Request) {
  // Ответ зависит от пользователя: не пререндерим при сборке.
  await connection();
  const user = await getSessionUser();
  if (!user) return error("unauthorized", 401);
  const limit = await hitRateLimit(user.id, "zipExport");
  if (!limit.ok) return rateLimitedResponse(limit.retryAfterSeconds);

  const id = projectIdSchema.safeParse(new URL(request.url).searchParams.get("projectId"));
  if (!id.success) return error("invalid", 400);

  const project = await getProject(user.id, id.data);
  if (!project) return error("notFound", 404);

  const { site, isSample } = await getProjectSite(user.id, project);
  if (isSample) return error("noSite", 409);

  try {
    const { slug, files } = await buildExportProject({ site, name: project.name });
    const zip = await zipProject(slug, files);
    return new Response(zip as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${slug}.zip"`,
        "Content-Length": String(zip.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (cause) {
    console.error("ZIP export failed", project.id, cause);
    return error("internal", 500);
  }
}

function error(code: ZipExportError, status: number) {
  return Response.json({ error: code }, { status, headers: { "Cache-Control": "no-store" } });
}
