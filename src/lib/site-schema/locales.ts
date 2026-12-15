import { z } from "zod";

/**
 * Языки генерируемых сайтов. Совпадают с языками интерфейса платформы,
 * но заданы отдельно: схема сайта используется и в экспортируемом проекте.
 */
export const SITE_LOCALES = ["ru", "en", "uz", "uz-Cyrl"] as const;
export type SiteLocale = (typeof SITE_LOCALES)[number];

export const siteLocaleSchema = z.enum(SITE_LOCALES);
