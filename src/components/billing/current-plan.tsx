import { Sparkles } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { DAILY_CHAT_EDITS } from "@/lib/billing/plans";
import { creditBalance } from "@/lib/db/queries/profiles";

/** Текущий тариф и остаток генераций. Читает сессию — только внутри Suspense. */
export async function CurrentPlan() {
  const current = await getCurrentUser();
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }
  const t = await getTranslations("Billing.current");
  const { profile } = current;
  const isPro = profile.plan === "pro";

  return (
    <Card>
      <CardHeader>
        <CardDescription>{t("title")}</CardDescription>
        <CardTitle className="flex items-center gap-3 text-2xl">
          {isPro ? "Pro" : "Free"}
          <Badge variant={isPro ? "default" : "secondary"}>{t("active")}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 sm:grid-cols-3">
        <Stat
          label={t("balance")}
          value={
            <span className="flex items-center gap-2">
              <Sparkles className="text-primary size-6" />
              {creditBalance(profile)}
            </span>
          }
          hint={t("balanceHint")}
        />
        <Stat
          label={t("breakdown")}
          value={`${profile.planCredits} + ${profile.bonusCredits}`}
          hint={t("breakdownHint")}
        />
        <Stat
          label={t("chatEdits")}
          value={DAILY_CHAT_EDITS[profile.plan]}
          hint={t("chatEditsHint")}
        />
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint: string }) {
  return (
    <div className="space-y-1">
      <p className="text-muted-foreground text-sm">{label}</p>
      <div className="font-heading text-3xl font-semibold tabular-nums">{value}</div>
      <p className="text-muted-foreground text-xs">{hint}</p>
    </div>
  );
}

export function CurrentPlanSkeleton() {
  return <Skeleton className="h-48 w-full rounded-xl" />;
}
