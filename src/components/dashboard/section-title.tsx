"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import { sectionOf } from "@/components/dashboard/nav-items";
import { usePathname } from "@/i18n/navigation";

/** Название текущего раздела в шапке дашборда (адрес читается при запросе — за Suspense). */
export function SectionTitle() {
  return (
    <Suspense>
      <CurrentSectionTitle />
    </Suspense>
  );
}

function CurrentSectionTitle() {
  const t = useTranslations("Dashboard.nav");
  const section = sectionOf(usePathname());
  return (
    <span className="font-heading truncate font-medium">{section ? t(section.key) : null}</span>
  );
}
