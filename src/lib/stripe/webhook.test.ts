import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";

import { decideBillingAction } from "./webhook";

const USER = "11111111-2222-3333-4444-555555555555";

const subscription = {
  id: "sub_1",
  status: "active",
  customer: "cus_1",
  start_date: 1_800_000_000,
  cancel_at_period_end: false,
  metadata: { user_id: USER, product: "pro" },
  items: {
    data: [
      {
        price: { id: "price_pro" },
        current_period_start: 1_800_000_000,
        current_period_end: 1_802_592_000,
      },
    ],
  },
} as unknown as Stripe.Subscription;

const deps = { retrieveSubscription: vi.fn(async () => subscription) };
const event = (type: string, object: object) =>
  ({ id: "evt_1", type, data: { object } }) as unknown as Stripe.Event;

describe("decideBillingAction", () => {
  it("grants the credit pack for a paid one-time checkout", async () => {
    const action = await decideBillingAction(
      event("checkout.session.completed", {
        id: "cs_1",
        mode: "payment",
        payment_status: "paid",
        metadata: { user_id: USER, product: "credits" },
        client_reference_id: USER,
        customer: "cus_1",
        amount_total: 900,
        currency: "usd",
      }),
      deps,
    );
    expect(action).toEqual({
      kind: "grantPack",
      owner: { userId: USER, customerId: "cus_1" },
      credits: 200,
      checkoutSessionId: "cs_1",
      amount: 900,
      currency: "usd",
    });
  });

  it("waits for delayed payments and ignores unknown products", async () => {
    const base = { id: "cs_1", mode: "payment", metadata: { user_id: USER, product: "credits" } };
    await expect(
      decideBillingAction(
        event("checkout.session.completed", { ...base, payment_status: "unpaid" }),
        deps,
      ),
    ).resolves.toMatchObject({ kind: "ignore", reason: "notPaid" });
    await expect(
      decideBillingAction(
        event("checkout.session.completed", {
          ...base,
          payment_status: "paid",
          metadata: { user_id: USER },
        }),
        deps,
      ),
    ).resolves.toMatchObject({ kind: "ignore", reason: "product" });
  });

  it("links a new subscription without granting credits", async () => {
    const action = await decideBillingAction(
      event("checkout.session.completed", {
        id: "cs_2",
        mode: "subscription",
        subscription: "sub_1",
        customer: "cus_1",
        metadata: { user_id: USER, product: "pro" },
      }),
      deps,
    );
    expect(action).toMatchObject({
      kind: "syncSubscription",
      owner: { userId: USER },
      subscription: { id: "sub_1", status: "active", priceId: "price_pro" },
    });
  });

  it("renews Pro credits on the first and each recurring invoice only", async () => {
    const invoice = {
      id: "in_1",
      customer: "cus_1",
      amount_paid: 1900,
      currency: "usd",
      parent: { subscription_details: { subscription: "sub_1", metadata: { user_id: USER } } },
    };
    for (const reason of ["subscription_create", "subscription_cycle"]) {
      await expect(
        decideBillingAction(event("invoice.paid", { ...invoice, billing_reason: reason }), deps),
      ).resolves.toMatchObject({
        kind: "renewPro",
        credits: 500,
        invoiceId: "in_1",
        amount: 1900,
        owner: { userId: USER, customerId: "cus_1" },
        subscription: { currentPeriodEnd: new Date(1_802_592_000_000) },
      });
    }
    await expect(
      decideBillingAction(
        event("invoice.paid", { ...invoice, billing_reason: "subscription_update" }),
        deps,
      ),
    ).resolves.toMatchObject({ kind: "ignore" });
    await expect(
      decideBillingAction(
        event("invoice.paid", { ...invoice, parent: null, billing_reason: "manual" }),
        deps,
      ),
    ).resolves.toMatchObject({ kind: "ignore", reason: "notSubscription" });
  });

  it("ends Pro when the subscription is deleted", async () => {
    await expect(
      decideBillingAction(
        event("customer.subscription.deleted", { ...subscription, status: "canceled" }),
        deps,
      ),
    ).resolves.toMatchObject({
      kind: "endPro",
      owner: { userId: USER, customerId: "cus_1" },
      subscription: { id: "sub_1", status: "canceled" },
    });
  });
});
