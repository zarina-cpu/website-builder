import "server-only";

import Stripe from "stripe";

import { BILLING_PRODUCTS, type BillingProduct } from "./products";

export type StripeConfig = {
  secretKey: string;
  prices: Record<BillingProduct, string>;
  appUrl: string;
};

/** Настройки Stripe из .env.local; чего-то не хватает — null (кнопки оплаты неактивны). */
export function stripeConfig(): StripeConfig | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const pro = process.env[BILLING_PRODUCTS.pro.envKey]?.trim();
  const credits = process.env[BILLING_PRODUCTS.credits.envKey]?.trim();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  if (!secretKey || !pro || !credits) return null;
  return { secretKey, prices: { pro, credits }, appUrl };
}

let client: { key: string; stripe: Stripe } | null = null;

/** Клиент Stripe (только сервер). Версия API — та, с которой выпущен пакет stripe. */
export function getStripe(secretKey: string): Stripe {
  if (client?.key !== secretKey) {
    client = {
      key: secretKey,
      stripe: new Stripe(secretKey, {
        appInfo: { name: "AI Website Builder" },
        maxNetworkRetries: 2,
        timeout: 20_000,
      }),
    };
  }
  return client.stripe;
}
