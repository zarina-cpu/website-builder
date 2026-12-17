import { Suspense } from "react";

import { BillingAlert } from "@/components/billing/billing-alert";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardTopbar } from "@/components/dashboard/dashboard-topbar";
import { UserPanel, UserPanelSkeleton } from "@/components/dashboard/user-panel";

/**
 * Каркас дашборда: сайдбар (компьютер) / выезжающее меню (телефон) + шапка.
 * Доступ закрыт в proxy.ts; UserPanel дополнительно проверяет сессию на сервере.
 * Данные пользователя читаются из cookies — поэтому они за Suspense (Cache Components).
 */
export default function DashboardLayout({ children }: LayoutProps<"/[locale]/dashboard">) {
  const userPanel = (
    <Suspense fallback={<UserPanelSkeleton />}>
      <UserPanel />
    </Suspense>
  );

  return (
    <div className="flex min-h-svh">
      <DashboardSidebar footer={userPanel} />
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardTopbar mobileFooter={userPanel} />
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 md:px-8">
          <Suspense>
            <BillingAlert />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}
