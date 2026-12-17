import {
  PACK_CREDITS,
  PACK_PRICE_USD,
  PRO_PERIOD_CREDITS,
  PRO_PRICE_USD,
} from "@/lib/billing/plans";

/**
 * Что продаём через Stripe (SPEC §6.1). Цены берутся из plans.ts — это единственное
 * место с цифрами; скрипт `npm run stripe:setup` создаёт по ним товары в Stripe
 * и находит их по lookup_key.
 */
export const BILLING_PRODUCTS = {
  pro: {
    lookupKey: "aiwb_pro_monthly",
    mode: "subscription",
    name: "AI Website Builder Pro",
    description: `${PRO_PERIOD_CREDITS} site generations every month`,
    unitAmount: PRO_PRICE_USD * 100,
    interval: "month",
    envKey: "STRIPE_PRICE_PRO",
  },
  credits: {
    lookupKey: "aiwb_credits_20",
    mode: "payment",
    name: `AI Website Builder — ${PACK_CREDITS} credits`,
    description: `${PACK_CREDITS} site generations, never expire`,
    unitAmount: PACK_PRICE_USD * 100,
    interval: null,
    envKey: "STRIPE_PRICE_CREDITS",
  },
} as const;

export const CURRENCY = "usd";

export type BillingProduct = keyof typeof BILLING_PRODUCTS;
export const BILLING_PRODUCT_KEYS = Object.keys(BILLING_PRODUCTS) as BillingProduct[];

/** Язык страницы оплаты Stripe: узбекского там нет — Stripe выберет по браузеру. */
export function checkoutLocale(locale: string): "ru" | "en" | "auto" {
  return locale === "ru" || locale === "en" ? locale : "auto";
}

/** Коды ошибок /api/stripe/checkout — их переводит браузер (Billing.checkout.errors.<код>). */
export const CHECKOUT_ERRORS = [
  "unauthorized",
  "invalid",
  "notConfigured",
  "alreadyPro",
  "rateLimited",
  "unavailable",
] as const;
export type CheckoutErrorCode = (typeof CHECKOUT_ERRORS)[number];
