import "server-only";

import { and, eq, inArray, ne, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import {
  creditTransactions,
  payments,
  profiles,
  stripeEvents,
  subscriptions,
} from "@/lib/db/schema";
import type { BillingAction, Owner, SubscriptionRow } from "@/lib/stripe/webhook";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export type EventResult = "processed" | "duplicate" | "ignored" | "noOwner";

/** Статусы подписки, при которых у пользователя тариф Pro. */
const LIVE_STATUSES = ["active", "trialing", "past_due"];

/**
 * Выполнить действие по событию Stripe (SPEC §6.3) одной транзакцией вместе с записью
 * в stripe_events. Событие уже было → ничего не делаем (идемпотентность по event.id).
 * Ошибка → откат всего, включая stripe_events, и Stripe пришлёт событие ещё раз.
 */
export async function processStripeEvent(
  event: { id: string; type: string },
  action: BillingAction,
): Promise<EventResult> {
  if (action.kind === "ignore") return "ignored";

  return getDb().transaction(async (tx) => {
    const [fresh] = await tx
      .insert(stripeEvents)
      .values({ id: event.id, type: event.type })
      .onConflictDoNothing()
      .returning({ id: stripeEvents.id });
    if (!fresh) return "duplicate";

    const userId = await resolveUser(tx, action.owner);
    // Повтор не поможет — событие записано, чтобы Stripe не слал его бесконечно.
    if (!userId) return "noOwner";

    const [profile] = await tx
      .select({ planCredits: profiles.planCredits })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .for("update");
    if (!profile) return "noOwner";

    switch (action.kind) {
      case "grantPack": {
        const [payment] = await tx
          .insert(payments)
          .values({
            userId,
            kind: "pack",
            stripeCheckoutSessionId: action.checkoutSessionId,
            amount: action.amount,
            currency: action.currency,
            status: "paid",
          })
          .onConflictDoNothing()
          .returning({ id: payments.id });
        if (!payment) return "duplicate"; // эту покупку уже начислило другое событие
        await tx
          .update(profiles)
          .set({ bonusCredits: sqlAdd(profiles.bonusCredits, action.credits) })
          .where(eq(profiles.id, userId));
        await tx.insert(creditTransactions).values({
          userId,
          delta: action.credits,
          bucket: "bonus",
          reason: "pack_purchase",
          stripeEventId: event.id,
        });
        return "processed";
      }

      case "syncSubscription":
        await upsertSubscription(tx, userId, action.subscription);
        return "processed";

      case "renewPro": {
        await upsertSubscription(tx, userId, action.subscription);
        const [payment] = await tx
          .insert(payments)
          .values({
            userId,
            kind: "subscription",
            stripeInvoiceId: action.invoiceId,
            amount: action.amount,
            currency: action.currency,
            status: "paid",
          })
          .onConflictDoNothing()
          .returning({ id: payments.id });
        if (!payment) return "duplicate";
        // Кредиты Pro не копятся: остаток прошлого периода сгорает, начисляется полный объём.
        if (profile.planCredits > 0) {
          await tx.insert(creditTransactions).values({
            userId,
            delta: -profile.planCredits,
            bucket: "plan",
            reason: "subscription_reset",
          });
        }
        await tx
          .update(profiles)
          .set({ plan: "pro", planCredits: action.credits })
          .where(eq(profiles.id, userId));
        await tx.insert(creditTransactions).values({
          userId,
          delta: action.credits,
          bucket: "plan",
          reason: "subscription_renewal",
          stripeEventId: event.id,
        });
        return "processed";
      }

      case "endPro": {
        await upsertSubscription(tx, userId, action.subscription);
        const [other] = await tx
          .select({ id: subscriptions.id })
          .from(subscriptions)
          .where(
            and(
              eq(subscriptions.userId, userId),
              ne(subscriptions.id, action.subscription.id),
              inArray(subscriptions.status, LIVE_STATUSES),
            ),
          )
          .limit(1);
        if (other) return "processed"; // есть другая живая подписка — Pro остаётся
        await tx
          .update(profiles)
          .set({ plan: "free", planCredits: 0 })
          .where(eq(profiles.id, userId));
        if (profile.planCredits > 0) {
          await tx.insert(creditTransactions).values({
            userId,
            delta: -profile.planCredits,
            bucket: "plan",
            reason: "subscription_reset",
            stripeEventId: event.id,
          });
        }
        return "processed";
      }
    }
  });
}

/** user_id из metadata, если такой профиль есть; иначе — по клиенту Stripe. */
async function resolveUser(tx: Tx, owner: Owner): Promise<string | null> {
  if (owner.userId && /^[0-9a-f-]{36}$/i.test(owner.userId)) {
    const [row] = await tx
      .select({ id: profiles.id, customer: profiles.stripeCustomerId })
      .from(profiles)
      .where(eq(profiles.id, owner.userId));
    if (row) {
      // Клиент Stripe другого пользователя не может начислить этому.
      if (row.customer && owner.customerId && row.customer !== owner.customerId) return null;
      return row.id;
    }
  }
  if (!owner.customerId) return null;
  const [row] = await tx
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.stripeCustomerId, owner.customerId));
  return row?.id ?? null;
}

async function upsertSubscription(tx: Tx, userId: string, sub: SubscriptionRow) {
  await tx
    .insert(subscriptions)
    .values({ ...sub, userId })
    .onConflictDoUpdate({
      target: subscriptions.id,
      set: {
        status: sub.status,
        priceId: sub.priceId,
        currentPeriodStart: sub.currentPeriodStart,
        currentPeriodEnd: sub.currentPeriodEnd,
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      },
      // Подписка принадлежит тому, за кем записана первой.
      setWhere: eq(subscriptions.userId, userId),
    });
}

function sqlAdd(column: typeof profiles.bonusCredits, value: number) {
  return sql`${column} + ${value}`;
}
