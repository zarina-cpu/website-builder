import { describe, expect, it, vi } from "vitest";

import { AlreadyProError, createCheckoutSession, type CheckoutDeps } from "./checkout";
import { BILLING_PRODUCTS, checkoutLocale } from "./products";

const config = {
  secretKey: "sk_test_x",
  prices: { pro: "price_pro", credits: "price_credits" },
  appUrl: "http://localhost:3000",
};
const user = { id: "u1", email: "a@example.com", name: "Ann" };

function deps(customerInDb: string | null = null) {
  const customersCreate = vi.fn(async () => ({ id: "cus_new" }));
  const sessionsCreate = vi.fn<
    (params: Record<string, unknown>) => Promise<{ id: string; url: string }>
  >(async () => ({
    id: "cs_test_1",
    url: "https://checkout.stripe.com/c/pay/cs_test_1",
  }));
  const saveCustomerId = vi.fn(async (id: string) => customerInDb ?? id);
  const d = {
    stripe: {
      customers: { create: customersCreate },
      checkout: { sessions: { create: sessionsCreate } },
    },
    config,
    saveCustomerId,
  } as unknown as CheckoutDeps;
  return { d, customersCreate, sessionsCreate, saveCustomerId };
}

describe("createCheckoutSession", () => {
  it("creates a subscription checkout for Pro with the user in metadata", async () => {
    const { d, sessionsCreate, customersCreate } = deps();
    const result = await createCheckoutSession(d, {
      user,
      profile: { plan: "free", stripeCustomerId: "cus_old" },
      product: "pro",
      locale: "ru",
    });
    expect(customersCreate).not.toHaveBeenCalled();
    expect(result.url).toContain("checkout.stripe.com");
    expect(sessionsCreate.mock.calls[0]![0]).toMatchObject({
      mode: "subscription",
      customer: "cus_old",
      client_reference_id: "u1",
      line_items: [{ price: "price_pro", quantity: 1 }],
      metadata: { user_id: "u1", product: "pro" },
      subscription_data: { metadata: { user_id: "u1", product: "pro" } },
      locale: "ru",
      success_url:
        "http://localhost:3000/ru/dashboard/billing/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "http://localhost:3000/ru/dashboard/billing?checkout=canceled",
    });
  });

  it("creates a one-time payment for the credit pack and a Stripe customer once", async () => {
    const { d, sessionsCreate, customersCreate, saveCustomerId } = deps();
    await createCheckoutSession(d, {
      user,
      profile: { plan: "pro", stripeCustomerId: null },
      product: "credits",
      locale: "uz-Cyrl",
    });
    expect(customersCreate).toHaveBeenCalledWith(
      { email: "a@example.com", name: "Ann", metadata: { user_id: "u1" } },
      { idempotencyKey: "customer-u1" },
    );
    expect(saveCustomerId).toHaveBeenCalledWith("cus_new");
    const params = sessionsCreate.mock.calls[0]![0];
    expect(params).toMatchObject({
      mode: "payment",
      customer: "cus_new",
      line_items: [{ price: "price_credits", quantity: 1 }],
      payment_intent_data: { metadata: { user_id: "u1", product: "credits" } },
      locale: "auto",
    });
    expect(params).not.toHaveProperty("subscription_data");
  });

  it("uses the customer saved by a parallel request", async () => {
    const { d, sessionsCreate } = deps("cus_winner");
    await createCheckoutSession(d, {
      user,
      profile: { plan: "free", stripeCustomerId: null },
      product: "credits",
      locale: "en",
    });
    expect(sessionsCreate.mock.calls[0]![0]).toMatchObject({ customer: "cus_winner" });
  });

  it("does not sell Pro twice", async () => {
    const { d, sessionsCreate } = deps();
    await expect(
      createCheckoutSession(d, {
        user,
        profile: { plan: "pro", stripeCustomerId: "cus_1" },
        product: "pro",
        locale: "ru",
      }),
    ).rejects.toBeInstanceOf(AlreadyProError);
    expect(sessionsCreate).not.toHaveBeenCalled();
  });
});

describe("products", () => {
  it("match the prices in plans.ts", () => {
    expect(BILLING_PRODUCTS.pro).toMatchObject({
      unitAmount: 1900,
      interval: "month",
      mode: "subscription",
    });
    expect(BILLING_PRODUCTS.credits).toMatchObject({
      unitAmount: 900,
      interval: null,
      mode: "payment",
    });
  });
  it("maps app languages to Stripe Checkout languages", () => {
    expect(["ru", "en", "uz", "uz-Cyrl"].map(checkoutLocale)).toEqual(["ru", "en", "auto", "auto"]);
  });
});
