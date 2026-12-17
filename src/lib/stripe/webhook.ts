import type Stripe from "stripe";

import { PACK_CREDITS, PRO_PERIOD_CREDITS } from "@/lib/billing/plans";

/** Подписка в том виде, в каком она лежит в таблице subscriptions. */
export type SubscriptionRow = {
  id: string;
  status: string;
  priceId: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
};

/** Кому относится событие: user_id из metadata (ставит наш Checkout) и клиент Stripe — запасной путь. */
export type Owner = { userId: string | null; customerId: string | null };

/**
 * Что сделать в базе по событию Stripe (SPEC §6.3). Решение — здесь, без базы
 * (легко тестировать); выполнение — applyBillingAction() одной транзакцией.
 */
export type BillingAction =
  | {
      kind: "grantPack";
      owner: Owner;
      credits: number;
      checkoutSessionId: string;
      amount: number;
      currency: string;
    }
  | { kind: "syncSubscription"; owner: Owner; subscription: SubscriptionRow }
  | {
      kind: "renewPro";
      owner: Owner;
      credits: number;
      invoiceId: string;
      amount: number;
      currency: string;
      subscription: SubscriptionRow;
    }
  | { kind: "endPro"; owner: Owner; subscription: SubscriptionRow }
  | { kind: "ignore"; reason: string };

/** События, которые обрабатываем; остальные webhook подтверждает и пропускает. */
export const HANDLED_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

type Deps = {
  /** Свежая подписка из Stripe (у событий счёта и Checkout её полей нет). */
  retrieveSubscription: (id: string) => Promise<Stripe.Subscription>;
};

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

export function subscriptionRow(sub: Stripe.Subscription): SubscriptionRow {
  const item = sub.items.data[0];
  return {
    id: sub.id,
    status: sub.status,
    priceId: item?.price.id ?? "",
    currentPeriodStart: new Date((item?.current_period_start ?? sub.start_date) * 1000),
    currentPeriodEnd: new Date((item?.current_period_end ?? sub.start_date) * 1000),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
  };
}

function subscriptionOwner(sub: Stripe.Subscription): Owner {
  return { userId: sub.metadata?.user_id ?? null, customerId: idOf(sub.customer) };
}

export async function decideBillingAction(event: Stripe.Event, deps: Deps): Promise<BillingAction> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      const owner: Owner = {
        userId: session.metadata?.user_id ?? session.client_reference_id ?? null,
        customerId: idOf(session.customer),
      };
      if (session.mode === "payment") {
        // Оплата, которая ещё идёт (банковский перевод), придёт отдельным async_payment_succeeded.
        if (session.payment_status !== "paid") return { kind: "ignore", reason: "notPaid" };
        if (session.metadata?.product !== "credits") return { kind: "ignore", reason: "product" };
        return {
          kind: "grantPack",
          owner,
          credits: PACK_CREDITS,
          checkoutSessionId: session.id,
          amount: session.amount_total ?? 0,
          currency: session.currency ?? "usd",
        };
      }
      if (session.mode === "subscription") {
        const subId = idOf(session.subscription);
        if (!subId) return { kind: "ignore", reason: "noSubscription" };
        // Кредиты Pro начисляет invoice.paid; здесь — только связь подписки с пользователем.
        const sub = await deps.retrieveSubscription(subId);
        return { kind: "syncSubscription", owner, subscription: subscriptionRow(sub) };
      }
      return { kind: "ignore", reason: "mode" };
    }

    case "invoice.paid": {
      const invoice = event.data.object;
      const details = invoice.parent?.subscription_details;
      const subId = idOf(details?.subscription);
      if (!subId) return { kind: "ignore", reason: "notSubscription" };
      // Новый период — только при создании подписки и очередном продлении (не при правке подписки).
      if (
        invoice.billing_reason !== "subscription_create" &&
        invoice.billing_reason !== "subscription_cycle"
      ) {
        return { kind: "ignore", reason: "billingReason" };
      }
      const sub = await deps.retrieveSubscription(subId);
      return {
        kind: "renewPro",
        owner: {
          userId: details?.metadata?.user_id ?? sub.metadata?.user_id ?? null,
          customerId: idOf(invoice.customer),
        },
        credits: PRO_PERIOD_CREDITS,
        invoiceId: invoice.id,
        amount: invoice.amount_paid,
        currency: invoice.currency,
        subscription: subscriptionRow(sub),
      };
    }

    case "invoice.payment_failed": {
      const subId = idOf(event.data.object.parent?.subscription_details?.subscription);
      if (!subId) return { kind: "ignore", reason: "notSubscription" };
      const sub = await deps.retrieveSubscription(subId);
      return {
        kind: "syncSubscription",
        owner: subscriptionOwner(sub),
        subscription: subscriptionRow(sub),
      };
    }

    case "customer.subscription.updated": {
      const sub = event.data.object;
      return {
        kind: "syncSubscription",
        owner: subscriptionOwner(sub),
        subscription: subscriptionRow(sub),
      };
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object;
      return { kind: "endPro", owner: subscriptionOwner(sub), subscription: subscriptionRow(sub) };
    }

    default:
      return { kind: "ignore", reason: "eventType" };
  }
}
