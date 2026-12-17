import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PaymentRefresher } from "@/components/billing/payment-refresher";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { isCheckoutProcessed } from "@/lib/db/queries/billing";
import { creditBalance } from "@/lib/db/queries/profiles";
import { getCheckoutStatus } from "@/lib/stripe/session-status";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Billing.success");
  return { title: t("pageTitle") };
}

/** Возврат со Stripe после оплаты. Страница ничего не начисляет — ждёт webhook (SPEC §6.2). */
export default async function CheckoutSuccessPage({
  searchParams,
}: PageProps<"/[locale]/dashboard/billing/success">) {
  const t = await getTranslations("Billing.success");
  return (
    <>
      <PageHeader title={t("pageTitle")} />
      <Suspense fallback={<Skeleton className="h-48 w-full max-w-xl" />}>
        <PaymentResult searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function PaymentResult({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/dashboard/billing/success">["searchParams"];
}) {
  const current = await getCurrentUser();
  if (!current) return redirect({ href: "/sign-in", locale: await getLocale() });
  const t = await getTranslations("Billing.success");
  const query = await searchParams;
  const sessionId = typeof query.session_id === "string" ? query.session_id : "";

  const status = await getCheckoutStatus(current.user.id, sessionId);
  const processed =
    status.state === "paid" &&
    ((status.product === "pro" && current.profile.plan === "pro") ||
      (await isCheckoutProcessed(current.user.id, sessionId)));

  const view =
    status.state === "notFound"
      ? { icon: CircleAlert, title: t("notFound"), text: t("notFoundText") }
      : status.state === "open"
        ? { icon: CircleAlert, title: t("open"), text: t("openText") }
        : processed
          ? {
              icon: CheckCircle2,
              title: t(status.product === "pro" ? "donePro" : "doneCredits"),
              text: t("balance", { count: creditBalance(current.profile) }),
            }
          : { icon: Loader2, title: t("paid"), text: t("waiting") };
  const Icon = view.icon;

  return (
    <Card className="max-w-xl">
      <PaymentRefresher active={status.state === "paid" && !processed} />
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-xl">
          <Icon
            className={
              Icon === Loader2
                ? "text-primary size-6 animate-spin"
                : Icon === CheckCircle2
                  ? "size-6 text-emerald-600"
                  : "text-muted-foreground size-6"
            }
          />
          {view.title}
        </CardTitle>
        <CardDescription>{view.text}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/dashboard/projects">{t("toProjects")}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard/billing">{t("toBilling")}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
