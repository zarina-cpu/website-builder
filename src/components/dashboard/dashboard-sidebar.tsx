import type { ReactNode } from "react";

import { Brand } from "@/components/dashboard/brand";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";

/** Боковое меню на компьютере (на телефоне — MobileNav). */
export function DashboardSidebar({ footer }: { footer: ReactNode }) {
  return (
    <aside className="bg-sidebar sticky top-0 hidden h-svh w-64 shrink-0 flex-col gap-6 border-r p-4 md:flex">
      <Brand />
      <SidebarNav />
      <div className="mt-auto">{footer}</div>
    </aside>
  );
}
