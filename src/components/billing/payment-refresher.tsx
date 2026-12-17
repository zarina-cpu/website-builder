"use client";

import { useEffect } from "react";

import { useRouter } from "@/i18n/navigation";

const INTERVAL_MS = 3000;
const MAX_TRIES = 20; // ~1 минута

/** Пока webhook Stripe не обработал оплату — обновляем страницу раз в 3 с (не дольше минуты). */
export function PaymentRefresher({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let tries = 0;
    const timer = setInterval(() => {
      if (++tries > MAX_TRIES) return clearInterval(timer);
      router.refresh();
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
