import "server-only";

import { runBuilderFix } from "./builder";
import { runDesigner } from "./designer";
import { createGenerationGraph, type GenerationDeps } from "./graph";
import { noImages } from "./images";
import { runPlanner } from "./planner";
import { runAiReview } from "./reviewer";
import { createUnsplashResolver } from "./unsplash";

/**
 * Настоящие агенты Gemini для графа генерации. Новый набор на каждую генерацию:
 * поиск фото помнит уже выбранные картинки, чтобы они не повторялись на сайте.
 * Нет ключа Unsplash — сайт собирается без фотографий.
 */
export function createDefaultGenerationDeps(
  env: Record<string, string | undefined> = process.env,
): GenerationDeps {
  const unsplashKey = env.UNSPLASH_ACCESS_KEY?.trim();
  return {
    planner: (input, { signal }) => runPlanner(input, { signal }),
    designer: (input, { signal }) => runDesigner(input, { signal }),
    fixer: (input, { signal }) => runBuilderFix(input, { signal }),
    aiReview: (input, { signal }) => runAiReview(input, { signal }),
    resolveImage: unsplashKey ? createUnsplashResolver(unsplashKey) : noImages,
  };
}

export function createDefaultGenerationGraph() {
  return createGenerationGraph(createDefaultGenerationDeps());
}
