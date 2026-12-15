import "server-only";

import type { SiteType } from "@/lib/projects/schema";
import { designTokensSchema, type DesignTokens, type SiteLocale } from "@/lib/site-schema";

import { invokeAgent } from "./llm";
import { designerMessages } from "./prompts/designer";
import { designSchema, type DesignResult, type SitePlan } from "./schemas";
import { validateDesign } from "./validate";

export type Design = Omit<DesignResult, "theme"> & { theme: DesignTokens };

/** Агент 2: дизайн-токены, вариант каждой секции и стиль фотографий (SPEC §3.3). */
export async function runDesigner(
  input: { brief: string; siteType: SiteType; locales: SiteLocale[]; plan: SitePlan },
  options: { signal?: AbortSignal } = {},
): Promise<Design> {
  const design = await invokeAgent<DesignResult>({
    role: "designer",
    schema: designSchema(input.plan, input.locales),
    messages: designerMessages(input),
    validate: validateDesign,
    signal: options.signal,
  });
  // Приводим к схеме сайта (цвета в нижний регистр и т. п.).
  return { ...design, theme: designTokensSchema.parse(design.theme) };
}
