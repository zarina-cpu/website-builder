"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

import { usePathname, useRouter } from "@/i18n/navigation";

/** ?checkout=canceled после возврата со Stripe → сообщение, параметр убирается из адреса. */
export function CheckoutResultToast() {
  const t = useTranslations("Billing.checkout");
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const result = params.get("checkout");

  useEffect(() => {
    if (result !== "canceled") return;
    toast.info(t("canceled"));
    router.replace(pathname, { scroll: false });
  }, [result, t, router, pathname]);

  return null;
}
