import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CreditHistory, CreditHistorySkeleton } from "@/components/billing/credit-history";
import { CurrentPlan, CurrentPlanSkeleton } from "@/components/billing/current-plan";
import { PaymentHistory, PaymentHistorySkeleton } from "@/components/billing/payment-history";
import { CheckoutResultToast } from "@/components/billing/checkout-result-toast";
import { PricingCards, PricingCardsSkeleton } from "@/components/billing/pricing-cards";
import { PageHeader } from "@/components/dashboard/page-header";
import { getCurrentUser } from "@/lib/auth/current-user";
import { stripeConfig } from "@/lib/stripe/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard.nav");
  return { title: t("billing") };
}

export default async function BillingPage() {
  const t = await getTranslations("Dashboard.billing");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<CurrentPlanSkeleton />}>
        <CurrentPlan />
      </Suspense>
      <Suspense fallback={<PricingCardsSkeleton />}>
        <Pricing />
      </Suspense>
      <Suspense>
        <CheckoutResultToast />
      </Suspense>
      <Suspense fallback={<CreditHistorySkeleton />}>
        <CreditHistory />
      </Suspense>
      <Suspense fallback={<PaymentHistorySkeleton />}>
        <PaymentHistory />
      </Suspense>
    </>
  );
}

async function Pricing() {
  const current = await getCurrentUser();
  return (
    <PricingCards plan={current?.profile.plan ?? "free"} configured={stripeConfig() !== null} />
  );
}
