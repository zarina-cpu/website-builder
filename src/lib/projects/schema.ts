import { z } from "zod";

import { routing } from "@/i18n/routing";
import { TEMPLATE_IDS } from "@/lib/templates/ids";

/**
 * Проверка формы «Новый проект» — общая для браузера и сервера.
 * Тексты ошибок — ключи переводов Projects.errors.*
 */
export const SITE_TYPES = ["landing", "business", "portfolio"] as const;
export type SiteType = (typeof SITE_TYPES)[number];

export const PROJECT_NAME_MAX = 80;
export const PROJECT_BRIEF_MIN = 10;
export const PROJECT_BRIEF_MAX = 2000;
/** Сколько проектов может быть у одного пользователя (защита от злоупотреблений). */
export const MAX_PROJECTS_PER_USER = 100;

const localeSchema = z.enum(routing.locales);

export const createProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: "nameRequired" })
      .max(PROJECT_NAME_MAX, { error: "nameTooLong" }),
    siteType: z.enum(SITE_TYPES, { error: "siteTypeRequired" }),
    brief: z
      .string()
      .trim()
      .min(PROJECT_BRIEF_MIN, { error: "briefTooShort" })
      .max(PROJECT_BRIEF_MAX, { error: "briefTooLong" }),
    defaultLocale: localeSchema,
    /** Все языки сайта, включая основной. */
    locales: z.array(localeSchema).min(1),
  })
  .refine((v) => v.locales.includes(v.defaultLocale), {
    error: "defaultLocaleMissing",
    path: ["locales"],
  })
  .transform((v) => ({ ...v, locales: [...new Set(v.locales)] }));

/** Новый проект из шаблона (бесплатный конструктор): без описания идеи, тип берётся у шаблона. */
export const createFromTemplateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: "nameRequired" })
      .max(PROJECT_NAME_MAX, { error: "nameTooLong" }),
    templateId: z.enum(TEMPLATE_IDS, { error: "templateRequired" }),
    defaultLocale: localeSchema,
    locales: z.array(localeSchema).min(1),
  })
  .refine((v) => v.locales.includes(v.defaultLocale), {
    error: "defaultLocaleMissing",
    path: ["locales"],
  })
  .transform((v) => ({ ...v, locales: [...new Set(v.locales)] }));

export type CreateFromTemplateInput = z.input<typeof createFromTemplateSchema>;
export type CreateFromTemplateData = z.output<typeof createFromTemplateSchema>;

export type CreateProjectInput = z.input<typeof createProjectSchema>;
export type CreateProjectData = z.output<typeof createProjectSchema>;

export const projectIdSchema = z.uuid();
