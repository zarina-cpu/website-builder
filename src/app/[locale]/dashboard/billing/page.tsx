import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CreditHistory, CreditHistorySkeleton } from "@/components/billing/credit-history";
import { CurrentPlan, CurrentPlanSkeleton } from "@/components/billing/current-plan";
import { PricingCards } from "@/components/billing/pricing-cards";
import { PageHeader } from "@/components/dashboard/page-header";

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
      <PricingCards />
      <Suspense fallback={<CreditHistorySkeleton />}>
        <CreditHistory />
      </Suspense>
    </>
  );
}
