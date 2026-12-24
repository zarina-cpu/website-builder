import "server-only";

import { invokeAgent } from "../llm";
import { editorMessages, editReviewMessages, routerMessages } from "../prompts/edit";
import { createEditGraph, type EditDeps } from "./graph";
import { editReviewSchema, editSchema, routeSchema } from "./schemas";

// Правка должна уложиться в ~100 с (maxDuration чата), поэтому запасную модель ждём раньше.
const CHAT_FALLBACK_TIMEOUT_MS = 40_000;

/** Настоящие агенты Gemini для графа правок. */
export const defaultEditDeps: EditDeps = {
  route: (input, { signal }) =>
    invokeAgent({
      role: "router",
      schema: routeSchema(input.site.pages.flatMap((p) => p.sections.map((s) => s.id))),
      messages: routerMessages(input),
      signal,
      fallbackTimeoutMs: CHAT_FALLBACK_TIMEOUT_MS,
    }),
  edit: (input, { signal }) =>
    invokeAgent({
      role: "editor",
      schema: editSchema,
      messages: editorMessages({
        ...input,
        replyLocale: input.route.replyLocale,
        targetSectionIds: input.route.targetSectionIds,
        newSectionTypes: input.route.newSectionTypes,
      }),
      signal,
      fallbackTimeoutMs: CHAT_FALLBACK_TIMEOUT_MS,
    }),
  review: (input, { signal }) =>
    invokeAgent({
      role: "reviewer",
      schema: editReviewSchema,
      messages: editReviewMessages({ ...input, before: input.site }),
      signal,
      fallbackTimeoutMs: CHAT_FALLBACK_TIMEOUT_MS,
    }),
};

export function createDefaultEditGraph() {
  return createEditGraph(defaultEditDeps);
}
