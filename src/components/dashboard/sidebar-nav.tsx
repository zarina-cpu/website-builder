"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

import { DASHBOARD_NAV, sectionOf } from "@/components/dashboard/nav-items";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type SidebarNavProps = {
  /** Вызывается после клика (мобильное меню закрывается). */
  onNavigate?: () => void;
  /** Уникальное имя, чтобы подсветки в сайдбаре и мобильном меню не мешали друг другу. */
  layoutGroup?: string;
};

/**
 * Пункты меню дашборда с плавно «переезжающей» подсветкой активного раздела.
 * Текущий адрес (usePathname) на страницах с параметрами известен только при запросе,
 * поэтому подсветка — внутри Suspense, а до неё показываем меню без подсветки.
 */
export function SidebarNav(props: SidebarNavProps) {
  return (
    <Suspense fallback={<NavLinks {...props} />}>
      <ActiveSidebarNav {...props} />
    </Suspense>
  );
}

function ActiveSidebarNav(props: SidebarNavProps) {
  const active = sectionOf(usePathname())?.key;
  return <NavLinks {...props} active={active} />;
}

function NavLinks({
  onNavigate,
  layoutGroup = "sidebar",
  active,
}: SidebarNavProps & { active?: string }) {
  const t = useTranslations("Dashboard.nav");

  return (
    <nav aria-label={t("label")} className="flex flex-col gap-1">
      {DASHBOARD_NAV.map(({ key, href, icon: Icon }) => {
        const isActive = key === active;
        return (
          <Link
            key={key}
            href={href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
              "focus-visible:ring-ring/50 outline-none focus-visible:ring-3",
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {isActive && (
              <motion.span
                layoutId={`${layoutGroup}-active`}
                className="bg-accent absolute inset-0 rounded-lg"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <Icon className="relative size-4" />
            <span className="relative">{t(key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
