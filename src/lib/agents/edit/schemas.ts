import { z } from "zod";

import { SECTION_TYPES, SITE_LOCALES, type SectionType, type SiteLocale } from "@/lib/site-schema";

import { MAX_PATCH_OPS, type RawPatchOp } from "./apply";

/** Что хочет пользователь (SPEC §4.1, Router). */
export const CHAT_INTENTS = ["edit", "answer", "github_export", "regenerate"] as const;
export type ChatIntent = (typeof CHAT_INTENTS)[number];

export type RouteResult = {
  intent: ChatIntent;
  replyLocale: SiteLocale;
  targetSectionIds: string[];
  newSectionTypes: SectionType[];
  answer: string;
};

export function routeSchema(sectionIds: string[]): z.ZodType<RouteResult> {
  return z.object({
    intent: z
      .enum(CHAT_INTENTS)
      .describe(
        "edit — change the website; answer — a question or something you cannot do; github_export — upload/publish the code to GitHub; regenerate — create the whole website again from scratch.",
      ),
    replyLocale: z
      .enum(SITE_LOCALES)
      .describe("Language of the user's message: ru, en, uz (Latin) or uz-Cyrl (Cyrillic)."),
    targetSectionIds: z
      .array(z.enum(sectionIds as [string, ...string[]]))
      .max(8)
      .describe("Sections the edit is about. Empty if it is about colors/fonts/title only."),
    newSectionTypes: z
      .array(z.enum(SECTION_TYPES as [SectionType, ...SectionType[]]))
      .max(3)
      .describe("Types of NEW sections the user wants to add, if any."),
    answer: z
      .string()
      .max(1200)
      .describe("For intent answer: the reply to the user in replyLocale. Otherwise empty."),
  });
}

export type EditOutput = { ops: RawPatchOp[]; summary: string };

export const editSchema: z.ZodType<EditOutput> = z.object({
  ops: z
    .array(
      z.object({
        op: z.enum(["add", "remove", "replace", "move"]),
        path: z.string().max(200).describe('JSON Pointer, e.g. "/pages/0/sections/2/props/title"'),
        from: z.string().max(200).optional().describe('Only for "move": the source path.'),
        value: z
          .string()
          .max(20000)
          .optional()
          .describe(
            'For "add" and "replace": the new value as JSON text, e.g. "{\\"ru\\":\\"Меню\\"}" or "\\"#1d4ed8\\"".',
          ),
      }),
    )
    .max(MAX_PATCH_OPS),
  summary: z
    .string()
    .min(1)
    .max(400)
    .describe("One or two short sentences for the user, in the reply language: what was changed."),
});

export type EditReview = { done: boolean; problems: string[] };

export const editReviewSchema: z.ZodType<EditReview> = z.object({
  done: z.boolean().describe("true if the request is fully done and nothing else was damaged."),
  problems: z
    .array(z.string().max(300))
    .max(10)
    .describe("Concrete problems to fix. Empty if done."),
});
