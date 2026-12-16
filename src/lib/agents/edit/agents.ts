import "server-only";

import { invokeAgent } from "../llm";
import { editorMessages, editReviewMessages, routerMessages } from "../prompts/edit";
import { createEditGraph, type EditDeps } from "./graph";
import { editReviewSchema, editSchema, routeSchema } from "./schemas";

/** Настоящие агенты Gemini для графа правок. */
export const defaultEditDeps: EditDeps = {
  route: (input, { signal }) =>
    invokeAgent({
      role: "router",
      schema: routeSchema(input.site.pages.flatMap((p) => p.sections.map((s) => s.id))),
      messages: routerMessages(input),
      signal,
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
    }),
  review: (input, { signal }) =>
    invokeAgent({
      role: "reviewer",
      schema: editReviewSchema,
      messages: editReviewMessages({ ...input, before: input.site }),
      signal,
    }),
};

export function createDefaultEditGraph() {
  return createEditGraph(defaultEditDeps);
}
