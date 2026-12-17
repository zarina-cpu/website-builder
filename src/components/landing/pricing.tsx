import { Check } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  DAILY_CHAT_EDITS,
  FREE_SIGNUP_CREDITS,
  PACK_CREDITS,
  PACK_PRICE_USD,
  PRO_PERIOD_CREDITS,
  PRO_PRICE_USD,
} from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

import { SectionShell } from "./sections";

/** Тарифы на лендинге: те же цифры и тексты, что в «Оплате»; кнопки ведут в регистрацию. */
export async function LandingPricing() {
  const [t, tp, format] = await Promise.all([
    getTranslations("Landing.pricing"),
    getTranslations("Billing.pricing"),
    getFormatter(),
  ]);
  const usd = (value: number) =>
    format.number(value, { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  const plans = [
    {
      key: "free",
      price: usd(0),
      period: null,
      features: [
        tp("free.f1", { count: FREE_SIGNUP_CREDITS }),
        tp("chatEdits", { count: DAILY_CHAT_EDITS.free }),
        tp("free.f3"),
      ],
    },
    {
      key: "pro",
      price: usd(PRO_PRICE_USD),
      period: tp("perMonth"),
      features: [
        tp("pro.f1", { count: PRO_PERIOD_CREDITS }),
        tp("chatEdits", { count: DAILY_CHAT_EDITS.pro }),
        tp("pro.f3"),
      ],
      highlighted: true,
    },
    {
      key: "pack",
      price: usd(PACK_PRICE_USD),
      period: tp("oneTime"),
      features: [tp("pack.f1", { count: PACK_CREDITS }), tp("pack.f2"), tp("pack.f3")],
    },
  ] as const;

  return (
    <SectionShell id="plans" title={t("title")} subtitle={t("subtitle")}>
      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.key}
            className={cn(
              "bg-card flex flex-col gap-6 rounded-xl border p-6",
              "highlighted" in plan && "border-primary ring-primary/20 ring-2",
            )}
          >
            <div className="space-y-1">
              <h3 className="font-heading text-lg font-semibold">{tp(`${plan.key}.name`)}</h3>
              <p className="text-muted-foreground text-sm">{tp(`${plan.key}.description`)}</p>
            </div>
            <p className="flex items-baseline gap-1">
              <span className="font-heading text-4xl font-semibold">{plan.price}</span>
              {plan.period && <span className="text-muted-foreground text-sm">{plan.period}</span>}
            </p>
            <ul className="flex-1 space-y-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Check className="text-primary mt-0.5 size-4 shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>
            <Button variant={"highlighted" in plan ? "default" : "outline"} asChild>
              <Link href="/sign-up">{t("cta")}</Link>
            </Button>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}
