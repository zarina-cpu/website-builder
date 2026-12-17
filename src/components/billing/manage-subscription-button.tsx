"use client";

import { ExternalLink, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ComponentProps } from "react";
import { toast } from "sonner";

import type { PortalResponse } from "@/app/api/stripe/portal/route";
import { Button } from "@/components/ui/button";

/** «Управлять подпиской» → кабинет Stripe (карта, счета, отмена). */
export function ManageSubscriptionButton(props: Omit<ComponentProps<typeof Button>, "onClick">) {
  const t = useTranslations("Billing.subscription");
  const locale = useLocale();
  const [pending, setPending] = useState(false);

  async function open() {
    setPending(true);
    try {
      const response = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      const body = (await response.json().catch(() => null)) as PortalResponse | null;
      if (body && "url" in body) {
        window.location.assign(body.url);
        return;
      }
      toast.error(t(body?.error === "rateLimited" ? "portalRateLimited" : "portalError"));
    } catch {
      toast.error(t("portalError"));
    }
    setPending(false);
  }

  return (
    <Button variant="outline" {...props} onClick={open} disabled={pending || props.disabled}>
      {pending ? <Loader2 className="animate-spin" /> : <ExternalLink />}
      {t("manage")}
    </Button>
  );
}
