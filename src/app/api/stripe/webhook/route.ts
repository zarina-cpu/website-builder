import type Stripe from "stripe";

import { processStripeEvent } from "@/lib/db/queries/stripe-events";
import { getStripe, stripeConfig } from "@/lib/stripe/server";
import { decideBillingAction, HANDLED_EVENTS } from "@/lib/stripe/webhook";

/**
 * POST /api/stripe/webhook — единственное место, где начисляются кредиты и включается Pro
 * (SPEC §6.3). Подпись проверяется по сырому телу запроса; повтор события ничего не меняет.
 */
export async function POST(request: Request) {
  const config = stripeConfig();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!config || !secret) {
    console.error("Stripe webhook is not configured");
    return new Response("Not configured", { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  const stripe = getStripe(config.secretKey);
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (!(HANDLED_EVENTS as readonly string[]).includes(event.type)) {
    return Response.json({ received: true, ignored: true });
  }

  try {
    const action = await decideBillingAction(event, {
      retrieveSubscription: (id) => stripe.subscriptions.retrieve(id),
    });
    const result = await processStripeEvent(event, action);
    if (result === "noOwner")
      console.warn("Stripe event without a known user", event.id, event.type);
    else console.info("Stripe event", event.type, result);
    return Response.json({ received: true, result });
  } catch (cause) {
    // 500 → Stripe повторит событие позже; в базе ничего не записано (откат транзакции).
    console.error("Stripe webhook failed", event.id, event.type, (cause as Error).message);
    return new Response("Webhook handler failed", { status: 500 });
  }
}
