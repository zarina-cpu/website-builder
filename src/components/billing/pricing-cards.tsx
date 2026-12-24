import { Check } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { CheckoutButton } from "./checkout-button";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CHAT_EDIT_COST,
  PACK_CREDITS,
  PACK_PRICE_USD,
  PRO_PERIOD_CREDITS,
  PRO_PRICE_USD,
  SITE_GENERATION_COST,
} from "@/lib/billing/plans";
import type { BillingProduct } from "@/lib/stripe/products";
import { cn } from "@/lib/utils";

/**
 * Тарифы и пакет. Покупка — Stripe Checkout (шаг 7.1); без ключей Stripe кнопки неактивны.
 * `plan` — текущий тариф пользователя: у Pro кнопка подписки заменяется на «Ваш тариф».
 */
export async function PricingCards({
  plan: currentPlan,
  configured,
}: {
  plan: "free" | "pro";
  configured: boolean;
}) {
  const t = await getTranslations("Billing.pricing");
  const format = await getFormatter();
  const usd = (value: number) =>
    format.number(value, { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  /** Сколько это в сайтах или правках чата. */
  const upTo = (credits: number) => ({
    sites: Math.floor(credits / SITE_GENERATION_COST),
    edits: Math.floor(credits / CHAT_EDIT_COST),
  });

  const plans = [
    {
      key: "free",
      price: usd(0),
      period: null,
      features: [t("free.f1"), t("free.f3")],
      cta: null,
    },
    {
      key: "pro",
      price: usd(PRO_PRICE_USD),
      period: t("perMonth"),
      features: [
        t("pro.f1", { count: PRO_PERIOD_CREDITS }),
        t("upTo", upTo(PRO_PERIOD_CREDITS)),
        t("pro.f3"),
      ],
      cta: t("pro.cta"),
      product: "pro" as BillingProduct,
      highlighted: true,
    },
    {
      key: "pack",
      price: usd(PACK_PRICE_USD),
      period: t("oneTime"),
      features: [
        t("pack.f1", { count: PACK_CREDITS }),
        t("upTo", upTo(PACK_CREDITS)),
        t("pack.f2"),
      ],
      cta: t("pack.cta"),
      product: "credits" as BillingProduct,
    },
  ] as const;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-heading text-xl font-semibold">{t("title")}</h2>
        {!configured && <Badge variant="outline">{t("notConfigured")}</Badge>}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <Card
            key={plan.key}
            className={cn(
              "flex flex-col",
              "highlighted" in plan && plan.highlighted && "border-primary ring-primary/20 ring-2",
            )}
          >
            <CardHeader>
              <CardTitle>{t(`${plan.key}.name`)}</CardTitle>
              <CardDescription>{t(`${plan.key}.description`)}</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 space-y-4">
              <p className="flex items-baseline gap-1">
                <span className="font-heading text-3xl font-semibold">{plan.price}</span>
                {plan.period && (
                  <span className="text-muted-foreground text-sm">{plan.period}</span>
                )}
              </p>
              <ul className="space-y-2 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="text-primary mt-0.5 size-4 shrink-0" />
                    {feature}
                  </li>
                ))}
              </ul>
            </CardContent>
            {"product" in plan && (
              <CardFooter>
                {plan.product === "pro" && currentPlan === "pro" ? (
                  <Button className="w-full" variant="secondary" disabled>
                    {t("pro.current")}
                  </Button>
                ) : (
                  <CheckoutButton
                    product={plan.product}
                    className="w-full"
                    variant={plan.key === "pro" ? "default" : "outline"}
                    disabled={!configured}
                  >
                    {plan.cta}
                  </CheckoutButton>
                )}
              </CardFooter>
            )}
          </Card>
        ))}
      </div>
      <p className="text-muted-foreground text-center text-sm">
        {t("costNote", { site: SITE_GENERATION_COST, edit: CHAT_EDIT_COST })}
      </p>
    </section>
  );
}

export function PricingCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-80" />
      ))}
    </div>
  );
}
