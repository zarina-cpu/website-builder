import { z } from "zod";

import { routing } from "@/i18n/routing";
import { getSessionUser } from "@/lib/auth/current-user";
import { hitRateLimit, rateLimitedResponse } from "@/lib/rate-limit";
import { getBillingProfile, saveStripeCustomerId } from "@/lib/db/queries/billing";
import { AlreadyProError, createCheckoutSession } from "@/lib/stripe/checkout";
import { BILLING_PRODUCT_KEYS, type CheckoutErrorCode } from "@/lib/stripe/products";
import { getStripe, stripeConfig } from "@/lib/stripe/server";

const bodySchema = z.object({
  product: z.enum(BILLING_PRODUCT_KEYS as [string, ...string[]]),
  locale: z.enum(routing.locales),
});

export type CheckoutResponse = { url: string } | { error: CheckoutErrorCode };

/** POST /api/stripe/checkout { product, locale } → { url } страницы оплаты Stripe (SPEC §6.2). */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return error("unauthorized", 401);
  const limit = await hitRateLimit(user.id, "checkout");
  if (!limit.ok) return rateLimitedResponse(limit.retryAfterSeconds);

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return error("invalid", 400);

  const config = stripeConfig();
  if (!config) return error("notConfigured", 503);

  const profile = await getBillingProfile(user.id);
  if (!profile) return error("unauthorized", 401);

  try {
    const session = await createCheckoutSession(
      {
        stripe: getStripe(config.secretKey),
        config,
        saveCustomerId: (id) => saveStripeCustomerId(user.id, id),
      },
      {
        user: { id: user.id, email: user.email, name: user.name },
        profile,
        product: body.data.product as (typeof BILLING_PRODUCT_KEYS)[number],
        locale: body.data.locale,
      },
    );
    return Response.json({ url: session.url } satisfies CheckoutResponse);
  } catch (cause) {
    if (cause instanceof AlreadyProError) return error("alreadyPro", 409);
    console.error("Stripe checkout failed", (cause as Error).message);
    return error("unavailable", 502);
  }
}

function error(code: CheckoutErrorCode, status: number) {
  return Response.json({ error: code } satisfies CheckoutResponse, { status });
}
