import type Stripe from "stripe";

import { BILLING_PRODUCTS, checkoutLocale, type BillingProduct } from "./products";
import type { StripeConfig } from "./server";

export type CheckoutDeps = {
  stripe: Pick<Stripe, "customers" | "checkout">;
  config: StripeConfig;
  /** Сохранить id клиента Stripe, если его ещё нет; вернуть тот, что в итоге в профиле. */
  saveCustomerId: (customerId: string) => Promise<string>;
};

export type CheckoutInput = {
  user: { id: string; email: string; name?: string | null };
  profile: { plan: "free" | "pro"; stripeCustomerId: string | null };
  product: BillingProduct;
  locale: string;
};

export class AlreadyProError extends Error {}

/**
 * Сессия Stripe Checkout (SPEC §6.2). Ничего не начисляет: кредиты и Pro выдаёт только
 * webhook после оплаты (шаг 7.2), по metadata.user_id / client_reference_id.
 */
export async function createCheckoutSession(deps: CheckoutDeps, input: CheckoutInput) {
  const { stripe, config } = deps;
  const { user, profile, product, locale } = input;
  if (product === "pro" && profile.plan === "pro") throw new AlreadyProError("Already on Pro");

  let customer = profile.stripeCustomerId;
  if (!customer) {
    const created = await stripe.customers.create(
      { email: user.email, name: user.name ?? undefined, metadata: { user_id: user.id } },
      // Повторный клик не создаёт второго клиента Stripe.
      { idempotencyKey: `customer-${user.id}` },
    );
    customer = await deps.saveCustomerId(created.id);
  }

  const def = BILLING_PRODUCTS[product];
  const metadata = { user_id: user.id, product };
  const billingUrl = `${config.appUrl}/${locale}/dashboard/billing`;

  const session = await stripe.checkout.sessions.create({
    mode: def.mode,
    customer,
    client_reference_id: user.id,
    line_items: [{ price: config.prices[product], quantity: 1 }],
    metadata,
    ...(def.mode === "subscription"
      ? { subscription_data: { metadata } }
      : { payment_intent_data: { metadata } }),
    locale: checkoutLocale(locale),
    success_url: `${billingUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${billingUrl}?checkout=canceled`,
  });
  if (!session.url) throw new Error("Stripe returned no checkout URL");
  return { id: session.id, url: session.url };
}
