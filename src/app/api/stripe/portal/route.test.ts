import { beforeEach, describe, expect, it, vi } from "vitest";

const getSessionUser = vi.fn();
const getBillingProfile = vi.fn();
const createSession = vi.fn<(params: unknown) => Promise<{ url: string }>>(async () => ({
  url: "https://billing.stripe.com/p/session/x",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/current-user", () => ({ getSessionUser }));
vi.mock("@/lib/db/queries/billing", () => ({ getBillingProfile }));
const hitRateLimit = vi.fn(async () => ({ ok: true }) as const);
vi.mock("@/lib/rate-limit", () => ({
  hitRateLimit,
  rateLimitedResponse: (retry: number) =>
    Response.json(
      { error: "rateLimited" },
      { status: 429, headers: { "Retry-After": String(retry) } },
    ),
}));
vi.mock("@/lib/stripe/portal", () => ({ findPortalConfiguration: async () => "bpc_1" }));
vi.mock("@/lib/stripe/server", () => ({
  stripeConfig: () =>
    process.env.STRIPE_SECRET_KEY
      ? { secretKey: "sk_test_x", appUrl: "http://localhost:3000" }
      : null,
  getStripe: () => ({ billingPortal: { sessions: { create: createSession } } }),
}));

const { POST } = await import("./route");
const call = (body: unknown = { locale: "ru" }) =>
  POST(
    new Request("http://localhost/api/stripe/portal", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  getSessionUser.mockResolvedValue({ id: "u1" });
  getBillingProfile.mockResolvedValue({ plan: "pro", stripeCustomerId: "cus_1" });
  createSession.mockClear();
});

describe("POST /api/stripe/portal", () => {
  it("opens the Stripe portal for the user's own customer", async () => {
    const response = await call();
    expect(await response.json()).toEqual({ url: "https://billing.stripe.com/p/session/x" });
    expect(createSession).toHaveBeenCalledWith({
      customer: "cus_1",
      configuration: "bpc_1",
      locale: "ru",
      return_url: "http://localhost:3000/ru/dashboard/billing",
    });
  });

  it("refuses without a session, a customer or Stripe keys", async () => {
    getSessionUser.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(401);
    expect((await call({ locale: "de" })).status).toBe(400);
    getBillingProfile.mockResolvedValueOnce({ plan: "free", stripeCustomerId: null });
    expect((await call()).status).toBe(409);
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect((await call()).status).toBe(503);
    expect(createSession).not.toHaveBeenCalled();
  });

  it("answers 429 with Retry-After when the user hits the limit", async () => {
    hitRateLimit.mockResolvedValueOnce({ ok: false, retryAfterSeconds: 42 } as never);
    const response = await call();
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(await response.json()).toEqual({ error: "rateLimited" });
    expect(hitRateLimit).toHaveBeenLastCalledWith("u1", "portal");
    expect(createSession).not.toHaveBeenCalled();
  });
});
