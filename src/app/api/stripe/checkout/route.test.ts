import { beforeEach, describe, expect, it, vi } from "vitest";

const getSessionUser = vi.fn();
const getBillingProfile = vi.fn();
const createCheckoutSession = vi.fn();
const hitRateLimit = vi.fn();
class AlreadyProError extends Error {}
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/current-user", () => ({ getSessionUser }));
vi.mock("@/lib/db/queries/billing", () => ({ getBillingProfile, saveStripeCustomerId: vi.fn() }));
vi.mock("@/lib/stripe/checkout", () => ({ AlreadyProError, createCheckoutSession }));
vi.mock("@/lib/stripe/server", () => ({
  stripeConfig: () =>
    process.env.STRIPE_SECRET_KEY
      ? { secretKey: "sk_test_x", appUrl: "http://localhost:3000" }
      : null,
  getStripe: () => ({}),
}));
vi.mock("@/lib/rate-limit", () => ({
  hitRateLimit,
  rateLimitedResponse: () => Response.json({ error: "rateLimited" }, { status: 429 }),
}));

const { POST } = await import("./route");
const call = (body: unknown = { product: "credits", locale: "uz" }) =>
  POST(
    new Request("http://localhost/api/stripe/checkout", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  getSessionUser.mockResolvedValue({ id: "u1", email: "a@b.c", name: "A" });
  getBillingProfile.mockResolvedValue({ plan: "free", stripeCustomerId: null });
  hitRateLimit.mockResolvedValue({ ok: true });
  createCheckoutSession.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/x" });
});

describe("POST /api/stripe/checkout", () => {
  it("returns the Stripe Checkout URL for the signed-in user", async () => {
    expect(await (await call()).json()).toEqual({ url: "https://checkout.stripe.com/c/pay/x" });
    const [, input] = createCheckoutSession.mock.calls[0]!;
    expect(input).toMatchObject({ user: { id: "u1" }, product: "credits", locale: "uz" });
  });

  it("maps every failure to a code the browser can translate", async () => {
    getSessionUser.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(401);
    expect((await call({ product: "gold", locale: "ru" })).status).toBe(400);
    expect((await call({ product: "pro", locale: "de" })).status).toBe(400);
    hitRateLimit.mockResolvedValueOnce({ ok: false, retryAfterSeconds: 5 });
    expect((await call()).status).toBe(429);
    createCheckoutSession.mockRejectedValueOnce(new AlreadyProError());
    expect(await (await call({ product: "pro", locale: "ru" })).json()).toEqual({
      error: "alreadyPro",
    });
    createCheckoutSession.mockRejectedValueOnce(new Error("Stripe down"));
    const down = await call();
    expect(down.status).toBe(502);
    expect(await down.json()).toEqual({ error: "unavailable" });
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect((await call()).status).toBe(503);
  });
});
