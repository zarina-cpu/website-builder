import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const processStripeEvent = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/queries/stripe-events", () => ({ processStripeEvent }));

const { POST } = await import("./route");

const SECRET = "whsec_test_secret";
const stripe = new Stripe("sk_test_dummy");

function signed(payload: object, secret = SECRET) {
  const body = JSON.stringify(payload);
  const signature = stripe.webhooks.generateTestHeaderString({ payload: body, secret });
  return new Request("http://localhost/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": signature },
    body,
  });
}

const packEvent = {
  id: "evt_pack",
  object: "event",
  type: "checkout.session.completed",
  data: {
    object: {
      id: "cs_1",
      object: "checkout.session",
      mode: "payment",
      payment_status: "paid",
      metadata: { user_id: "u1", product: "credits" },
      customer: "cus_1",
      amount_total: 900,
      currency: "usd",
    },
  },
};

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_dummy");
  vi.stubEnv("STRIPE_PRICE_PRO", "price_pro");
  vi.stubEnv("STRIPE_PRICE_CREDITS", "price_credits");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  processStripeEvent.mockReset();
});

describe("POST /api/stripe/webhook", () => {
  it("rejects a missing or forged signature", async () => {
    const noSig = new Request("http://localhost/api/stripe/webhook", {
      method: "POST",
      body: "{}",
    });
    expect((await POST(noSig)).status).toBe(400);
    expect((await POST(signed(packEvent, "whsec_other"))).status).toBe(400);
    expect(processStripeEvent).not.toHaveBeenCalled();
  });

  it("processes a signed event", async () => {
    processStripeEvent.mockResolvedValue("processed");
    const response = await POST(signed(packEvent));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true, result: "processed" });
    expect(processStripeEvent).toHaveBeenCalledWith(
      expect.objectContaining({ id: "evt_pack" }),
      expect.objectContaining({ kind: "grantPack", credits: 200, checkoutSessionId: "cs_1" }),
    );
  });

  it("acknowledges events it does not handle", async () => {
    const response = await POST(signed({ ...packEvent, type: "charge.succeeded" }));
    expect(await response.json()).toEqual({ received: true, ignored: true });
    expect(processStripeEvent).not.toHaveBeenCalled();
  });

  it("asks Stripe to retry when processing fails", async () => {
    processStripeEvent.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await POST(signed(packEvent))).status).toBe(500);
  });

  it("is unavailable without a webhook secret", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await POST(signed(packEvent))).status).toBe(503);
  });
});
