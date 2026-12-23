import { waitUntil } from "@vercel/functions";
import { z } from "zod";

import { createGenerationGraph } from "@/lib/agents/graph";
import { createDefaultGenerationDeps } from "@/lib/agents/generate";
import { getSessionUser } from "@/lib/auth/current-user";
import {
  completeGeneration,
  failGeneration,
  setGenerationStep,
  startGeneration,
} from "@/lib/db/queries/generations";
import { getProject } from "@/lib/db/queries/projects";
import { fakeAiMode, fakeGenerationDeps } from "@/lib/generation/fake-deps";
import { GENERATION_MAX_SECONDS } from "@/lib/generation/limits";
import { runSiteGeneration, type GenerationEvent } from "@/lib/generation/run";
import { projectIdSchema } from "@/lib/projects/schema";

// Генерация идёт внутри запроса; Vercel держит функцию до 5 минут.
export const maxDuration = 300;

const bodySchema = z.object({ projectId: projectIdSchema });

/**
 * POST /api/generate { projectId } — генерация сайта проекта (SPEC §3.4).
 * Ответ — поток событий (text/event-stream): started → step… → done | error.
 * Ошибки до старта — JSON { error } с кодом 400/401/402/404/409/429/503.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return json({ error: "unauthorized" }, 401);

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "invalid" }, 400);

  const project = await getProject(user.id, body.data.projectId);
  if (!project) return json({ error: "notFound" }, 404);

  const fakeMode = fakeAiMode();
  // Без ключа Gemini даже не начинаем — чтобы не списать кредит впустую.
  if (!fakeMode && !process.env.GOOGLE_API_KEY?.trim()) {
    return json({ error: "aiUnavailable" }, 503);
  }

  const started = await startGeneration(user.id, project.id);
  if (!started.ok) {
    const status = { noCredits: 402, busy: 409, rateLimited: 429 }[started.error];
    return json({ error: started.error }, status);
  }
  const { generationId } = started;

  const graph = createGenerationGraph(
    fakeMode ? fakeGenerationDeps(fakeMode) : createDefaultGenerationDeps(),
  );
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  const send = (event: GenerationEvent) => {
    if (!controller) return; // пользователь закрыл вкладку — генерация всё равно идёт
    try {
      controller.enqueue(
        encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`),
      );
    } catch {
      controller = null;
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
      send({ type: "started", generationId });
    },
    cancel() {
      controller = null;
    },
  });

  const job = runSiteGeneration({
    graph,
    input: {
      name: project.name,
      brief: project.brief,
      siteType: project.siteType,
      locales: project.locales,
      defaultLocale: project.defaultLocale,
    },
    store: {
      setStep: (step, requests) => setGenerationStep(user.id, generationId, step, requests),
      complete: (site, info) => completeGeneration(user.id, generationId, site, info),
      fail: (error, requests, tokens) =>
        failGeneration(user.id, generationId, error, requests, tokens),
    },
    emit: send,
    // Чуть меньше maxDuration — чтобы успеть вернуть кредит.
    signal: AbortSignal.timeout((GENERATION_MAX_SECONDS - 20) * 1000),
  }).finally(() => {
    try {
      controller?.close();
    } catch {
      // поток уже закрыт
    }
    controller = null;
  });
  // Не даём платформе остановить функцию, пока генерация не закончится.
  waitUntil(job);

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

function json(body: { error: string }, status: number) {
  return Response.json(body, { status });
}
