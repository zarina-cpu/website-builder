"use client";

import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ComponentProps } from "react";
import { toast } from "sonner";

import type { CheckoutResponse } from "@/app/api/stripe/checkout/route";
import { Button } from "@/components/ui/button";
import { CHECKOUT_ERRORS, type BillingProduct } from "@/lib/stripe/products";

/** Кнопка покупки: создаёт сессию Stripe Checkout и уводит на страницу оплаты Stripe. */
export function CheckoutButton({
  product,
  children,
  ...props
}: { product: BillingProduct } & Omit<ComponentProps<typeof Button>, "onClick">) {
  const t = useTranslations("Billing.checkout");
  const locale = useLocale();
  const [pending, setPending] = useState(false);

  async function start() {
    setPending(true);
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product, locale }),
      });
      const body = (await response.json().catch(() => null)) as CheckoutResponse | null;
      if (body && "url" in body) {
        window.location.assign(body.url);
        return; // уходим на Stripe — кнопка остаётся в состоянии загрузки
      }
      const code = CHECKOUT_ERRORS.find((e) => e === body?.error) ?? "unavailable";
      toast.error(t(`errors.${code}`));
    } catch {
      toast.error(t("errors.unavailable"));
    }
    setPending(false);
  }

  return (
    <Button {...props} onClick={start} disabled={pending || props.disabled}>
      {pending && <Loader2 className="animate-spin" />}
      {pending ? t("redirecting") : children}
    </Button>
  );
}
