import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { payments, profiles } from "@/lib/db/schema";

/** Данные профиля для оплаты. */
export async function getBillingProfile(userId: string) {
  const [row] = await getDb()
    .select({ plan: profiles.plan, stripeCustomerId: profiles.stripeCustomerId })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);
  return row ?? null;
}

/**
 * Запомнить клиента Stripe. Если параллельный запрос успел раньше — остаётся его id,
 * он и возвращается (у пользователя один клиент Stripe).
 */
export async function saveStripeCustomerId(userId: string, customerId: string) {
  const db = getDb();
  await db
    .update(profiles)
    .set({ stripeCustomerId: customerId })
    .where(and(eq(profiles.id, userId), isNull(profiles.stripeCustomerId)));
  const row = await getBillingProfile(userId);
  if (!row?.stripeCustomerId) throw new Error("Profile not found");
  return row.stripeCustomerId;
}

/** Webhook уже записал платёж по этой сессии Checkout (шаг 7.2)? */
export async function isCheckoutProcessed(userId: string, checkoutSessionId: string) {
  const [row] = await getDb()
    .select({ id: payments.id })
    .from(payments)
    .where(
      and(eq(payments.userId, userId), eq(payments.stripeCheckoutSessionId, checkoutSessionId)),
    )
    .limit(1);
  return Boolean(row);
}
