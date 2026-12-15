import "server-only";

import { runBuilderFix } from "./builder";
import { runDesigner } from "./designer";
import { createGenerationGraph, type GenerationDeps } from "./graph";
import { runPlanner } from "./planner";
import { runAiReview } from "./reviewer";

/** Настоящие агенты Gemini для графа генерации. */
export const defaultGenerationDeps: GenerationDeps = {
  planner: (input, { signal }) => runPlanner(input, { signal }),
  designer: (input, { signal }) => runDesigner(input, { signal }),
  fixer: (input, { signal }) => runBuilderFix(input, { signal }),
  aiReview: (input, { signal }) => runAiReview(input, { signal }),
};

export function createDefaultGenerationGraph() {
  return createGenerationGraph(defaultGenerationDeps);
}
