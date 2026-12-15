import { Briefcase, Palette, Rocket, type LucideIcon } from "lucide-react";

import type { SiteType } from "@/lib/projects/schema";

/** Иконки типов сайта. Подписи — Projects.siteTypes.<type>. */
export const SITE_TYPE_ICONS: Record<SiteType, LucideIcon> = {
  landing: Rocket,
  business: Briefcase,
  portfolio: Palette,
};
