import "server-only";

import { and, desc, eq, inArray, isNull } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { payments, profiles, subscriptions } from "@/lib/db/schema";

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

/** Статусы подписки, при которых действует Pro (совпадает с обработкой webhook). */
export const LIVE_SUBSCRIPTION_STATUSES = ["active", "trialing", "past_due"];

/** Текущая подписка Pro пользователя (самая поздняя из действующих) или null. */
export async function getActiveSubscription(userId: string) {
  const [row] = await getDb()
    .select({
      id: subscriptions.id,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
    })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        inArray(subscriptions.status, LIVE_SUBSCRIPTION_STATUSES),
      ),
    )
    .orderBy(desc(subscriptions.currentPeriodEnd))
    .limit(1);
  return row ?? null;
}

/** Последние платежи пользователя. */
export function listPayments(userId: string, limit = 20) {
  return getDb()
    .select({
      id: payments.id,
      kind: payments.kind,
      amount: payments.amount,
      currency: payments.currency,
      status: payments.status,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .where(eq(payments.userId, userId))
    .orderBy(desc(payments.createdAt))
    .limit(limit);
}
