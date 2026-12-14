import { CreditCard, FolderKanban, LayoutTemplate, Plug } from "lucide-react";

/** Разделы дашборда — порядок в меню. Подписи: Dashboard.nav.<key>. */
export const DASHBOARD_NAV = [
  { key: "projects", href: "/dashboard/projects", icon: FolderKanban },
  { key: "workspace", href: "/dashboard/workspace", icon: LayoutTemplate },
  { key: "integrations", href: "/dashboard/integrations", icon: Plug },
  { key: "billing", href: "/dashboard/billing", icon: CreditCard },
] as const;

export type DashboardSection = (typeof DASHBOARD_NAV)[number]["key"];

/** Раздел, к которому относится путь (без префикса языка). */
export function sectionOf(pathname: string) {
  return DASHBOARD_NAV.find((item) => pathname.startsWith(item.href));
}
