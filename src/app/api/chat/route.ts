import { waitUntil } from "@vercel/functions";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { createDefaultEditGraph } from "@/lib/agents/edit/agents";
import { HISTORY_LIMIT } from "@/lib/agents/edit/context";
import { fakeEditDeps } from "@/lib/agents/edit/fake-deps";
import { createEditGraph } from "@/lib/agents/edit/graph";
import { getSessionUser } from "@/lib/auth/current-user";
import { canUseAi } from "@/lib/billing/access";
import { CHAT_MESSAGE_MAX, CHAT_MESSAGES_PER_MINUTE, type ChatEvent } from "@/lib/chat/events";
import { runChatTurn } from "@/lib/chat/run";
import { addChatMessage, countRecentUserMessages, listChatMessages } from "@/lib/db/queries/chat";
import { getChatEditUsage, saveChatEdit } from "@/lib/db/queries/edits";
import { getProfile } from "@/lib/db/queries/profiles";
import { getProject } from "@/lib/db/queries/projects";
import { fakeAiMode } from "@/lib/generation/fake-deps";
import { projectIdSchema } from "@/lib/projects/schema";
import { getProjectSite } from "@/lib/projects/site";
import { idSchema, siteLocaleSchema } from "@/lib/site-schema";

export const maxDuration = 120;

const bodySchema = z.object({
  projectId: projectIdSchema,
  message: z.string().trim().min(1).max(CHAT_MESSAGE_MAX),
  /** Секция, выбранная в превью (необязательно). */
  focusSectionId: idSchema.optional(),
  /** Язык интерфейса — для служебных ответов, пока язык сообщения не определён. */
  locale: siteLocaleSchema.default("ru"),
});

/**
 * POST /api/chat — сообщение в AI-чат рабочей области (SPEC §4.1).
 * Ответ — поток событий: started → step… → reply | error.
 * Ошибки до старта — JSON { error }: 400/401/402 aiRequired/404/409 noSite/429/503.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return json({ error: "unauthorized" }, 401);

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "invalid" }, 400);
  const { projectId, message, focusSectionId, locale } = body.data;

  const project = await getProject(user.id, projectId);
  if (!project) return json({ error: "notFound" }, 404);

  // AI-чат — только Pro или с кредитами; на бесплатном тарифе сайт правят вручную.
  const profile = await getProfile(user.id);
  if (!profile || !canUseAi(profile)) return json({ error: "aiRequired" }, 402);

  const fakeMode = fakeAiMode();
  if (!fakeMode && !process.env.GOOGLE_API_KEY?.trim()) {
    return json({ error: "aiUnavailable" }, 503);
  }
  if ((await countRecentUserMessages(user.id)) >= CHAT_MESSAGES_PER_MINUTE) {
    return json({ error: "rateLimited" }, 429);
  }

  const { site, isSample } = await getProjectSite(user.id, project);
  if (isSample) return json({ error: "noSite" }, 409);

  const history = (await listChatMessages(user.id, project.id, HISTORY_LIMIT)).map((m) => ({
    role: m.role,
    content: m.content,
  }));
  const userMessage = await addChatMessage(user.id, project.id, {
    role: "user",
    content: message,
    targetSectionId: focusSectionId ?? null,
  });

  const graph = fakeMode ? createEditGraph(fakeEditDeps(fakeMode)) : createDefaultEditGraph();
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  const send = (event: ChatEvent) => {
    if (!controller) return;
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
      send({ type: "started", userMessage });
    },
    cancel() {
      controller = null;
    },
  });

  const baseVersionId = project.currentVersionId;
  const job = runChatTurn({
    graph,
    input: { site, message, history, focusSectionId },
    uiLocale: locale,
    store: {
      usage: () => getChatEditUsage(user.id),
      saveEdit: (edit) => saveChatEdit(user.id, project.id, { ...edit, baseVersionId }),
      reply: ({ content, action, resultVersionId }) =>
        addChatMessage(user.id, project.id, {
          role: "assistant",
          content,
          action,
          resultVersionId,
        }),
      text: async (l, key, values) => {
        const t = await getTranslations({ locale: l, namespace: "Workspace.chat" });
        return key === "limit"
          ? t("server.limit", { limit: values?.limit ?? 0 })
          : t(`server.${key}`);
      },
    },
    emit: send,
    signal: AbortSignal.timeout((maxDuration - 15) * 1000),
  }).finally(() => {
    try {
      controller?.close();
    } catch {
      // поток уже закрыт
    }
    controller = null;
  });
  // Правка доводится до конца, даже если вкладку закрыли.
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
