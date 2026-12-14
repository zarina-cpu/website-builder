import type { ReactNode } from "react";

import { LanguageSwitcher } from "@/components/common/language-switcher";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { SectionTitle } from "@/components/dashboard/section-title";

/** Шапка дашборда: меню (телефон), название раздела, язык и тема. */
export function DashboardTopbar({ mobileFooter }: { mobileFooter: ReactNode }) {
  return (
    <header className="bg-background/80 sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-4 backdrop-blur md:px-8">
      <MobileNav footer={mobileFooter} />
      <SectionTitle />
      <div className="ml-auto flex items-center gap-1">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </header>
  );
}
