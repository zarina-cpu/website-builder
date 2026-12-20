import { Sparkles } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { UserMenu } from "@/components/dashboard/user-menu";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { creditBalance } from "@/lib/db/queries/profiles";
import { isAdmin } from "@/lib/admin/access";

/** Низ сайдбара: остаток генераций, тариф и меню пользователя. Читает сессию — только внутри Suspense. */
export async function UserPanel() {
  const current = await getCurrentUser();
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }
  const t = await getTranslations("Dashboard");
  const { user, profile } = current;

  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/dashboard/billing"
        className="hover:bg-accent focus-visible:ring-ring/50 flex items-center justify-between rounded-lg border p-3 transition-colors outline-none focus-visible:ring-3"
      >
        <span className="flex flex-col">
          <span className="text-muted-foreground text-xs">{t("credits")}</span>
          <span className="font-heading flex items-center gap-1.5 text-lg font-semibold tabular-nums">
            <Sparkles className="text-primary size-4" />
            {creditBalance(profile)}
          </span>
        </span>
        <Badge variant={profile.plan === "pro" ? "default" : "secondary"}>
          {profile.plan === "pro" ? "Pro" : "Free"}
        </Badge>
      </Link>
      <UserMenu name={user.name ?? ""} email={user.email} isAdmin={isAdmin(user.id)} />
    </div>
  );
}

export function UserPanelSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
