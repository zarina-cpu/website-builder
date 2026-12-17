import { Sparkles } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { ManageSubscriptionButton } from "./manage-subscription-button";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { DAILY_CHAT_EDITS } from "@/lib/billing/plans";
import { getActiveSubscription } from "@/lib/db/queries/billing";
import { creditBalance } from "@/lib/db/queries/profiles";

/** Текущий тариф и остаток генераций. Читает сессию — только внутри Suspense. */
export async function CurrentPlan() {
  const current = await getCurrentUser();
  if (!current) {
    return redirect({ href: "/sign-in", locale: await getLocale() });
  }
  const [t, ts, format, subscription] = await Promise.all([
    getTranslations("Billing.current"),
    getTranslations("Billing.subscription"),
    getFormatter(),
    getActiveSubscription(current.user.id),
  ]);
  const { profile } = current;
  const isPro = profile.plan === "pro";
  const until = subscription
    ? format.dateTime(subscription.currentPeriodEnd, { dateStyle: "long" })
    : null;
  const subscriptionText = !subscription
    ? null
    : subscription.status === "past_due"
      ? ts("pastDue")
      : subscription.cancelAtPeriodEnd
        ? ts("cancels", { date: until! })
        : ts("renews", { date: until! });

  return (
    <Card>
      <CardHeader>
        <CardDescription>{t("title")}</CardDescription>
        <CardTitle className="flex items-center gap-3 text-2xl">
          {isPro ? "Pro" : "Free"}
          <Badge variant={isPro ? "default" : "secondary"}>{t("active")}</Badge>
        </CardTitle>
        {subscription && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <p
              className={
                subscription.status === "past_due"
                  ? "text-sm font-medium text-amber-700 dark:text-amber-300"
                  : "text-muted-foreground text-sm"
              }
            >
              {subscriptionText}
            </p>
            <ManageSubscriptionButton size="sm" />
          </div>
        )}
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
