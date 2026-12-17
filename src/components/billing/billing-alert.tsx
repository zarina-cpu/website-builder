import { CircleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/auth/current-user";
import { getActiveSubscription } from "@/lib/db/queries/billing";

/** Плашка во всём кабинете: Stripe не смог списать оплату Pro (статус past_due). */
export async function BillingAlert() {
  const user = await getSessionUser();
  if (!user) return null;
  const subscription = await getActiveSubscription(user.id);
  if (subscription?.status !== "past_due") return null;
  const t = await getTranslations("Billing.subscription");
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
    >
      <CircleAlert className="size-5 shrink-0" />
      <p className="flex-1">{t("pastDue")}</p>
      <Button size="sm" variant="outline" asChild>
        <Link href="/dashboard/billing">{t("fix")}</Link>
      </Button>
    </div>
  );
}
