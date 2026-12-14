"use client";

import { useTranslations } from "next-intl";

import { sectionOf } from "@/components/dashboard/nav-items";
import { usePathname } from "@/i18n/navigation";

/** Название текущего раздела в шапке дашборда. */
export function SectionTitle() {
  const t = useTranslations("Dashboard.nav");
  const section = sectionOf(usePathname());
  return (
    <span className="font-heading truncate font-medium">{section ? t(section.key) : null}</span>
  );
}
