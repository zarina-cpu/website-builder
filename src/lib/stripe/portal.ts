import type Stripe from "stripe";

/** Метка нашей настройки Customer Portal в Stripe (создаёт npm run stripe:setup). */
export const PORTAL_CONFIG_APP = "ai-website-builder";

/** Что пользователь может делать в кабинете Stripe: карта, счета, отмена в конце периода. */
export const PORTAL_FEATURES: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
  customer_update: { enabled: true, allowed_updates: ["email", "name", "address"] },
  invoice_history: { enabled: true },
  payment_method_update: { enabled: true },
  subscription_cancel: { enabled: true, mode: "at_period_end" },
};

/** Наша настройка портала, иначе — настройка Stripe по умолчанию (undefined). */
export async function findPortalConfiguration(stripe: Stripe) {
  const list = await stripe.billingPortal.configurations.list({ active: true, limit: 20 });
  return list.data.find((c) => c.metadata?.app === PORTAL_CONFIG_APP)?.id;
}
