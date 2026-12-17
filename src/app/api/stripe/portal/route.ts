import { z } from "zod";

import { routing } from "@/i18n/routing";
import { getSessionUser } from "@/lib/auth/current-user";
import { hitRateLimit, rateLimitedResponse } from "@/lib/rate-limit";
import { getBillingProfile } from "@/lib/db/queries/billing";
import { findPortalConfiguration } from "@/lib/stripe/portal";
import { checkoutLocale } from "@/lib/stripe/products";
import { getStripe, stripeConfig } from "@/lib/stripe/server";

const bodySchema = z.object({ locale: z.enum(routing.locales) });

export type PortalResponse =
  | { url: string }
  | {
      error:
        "unauthorized" | "invalid" | "notConfigured" | "noCustomer" | "rateLimited" | "unavailable";
    };

/**
 * POST /api/stripe/portal { locale } → { url } кабинета Stripe (Customer Portal):
 * карта, счета, отмена подписки. Изменения возвращаются к нам webhook'ом.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return error("unauthorized", 401);
  const limit = await hitRateLimit(user.id, "portal");
  if (!limit.ok) return rateLimitedResponse(limit.retryAfterSeconds);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return error("invalid", 400);
  const config = stripeConfig();
  if (!config) return error("notConfigured", 503);
  const profile = await getBillingProfile(user.id);
  if (!profile?.stripeCustomerId) return error("noCustomer", 409);

  try {
    const stripe = getStripe(config.secretKey);
    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripeCustomerId,
      configuration: await findPortalConfiguration(stripe),
      locale: checkoutLocale(body.data.locale),
      return_url: `${config.appUrl}/${body.data.locale}/dashboard/billing`,
    });
    return Response.json({ url: session.url } satisfies PortalResponse);
  } catch (cause) {
    console.error("Stripe portal failed", (cause as Error).message);
    return error("unavailable", 502);
  }
}

function error(code: Exclude<PortalResponse, { url: string }>["error"], status: number) {
  return Response.json({ error: code } satisfies PortalResponse, { status });
}
