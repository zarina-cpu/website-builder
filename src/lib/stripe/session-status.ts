import "server-only";

import { getStripe, stripeConfig } from "./server";

export type CheckoutStatus =
  { state: "notFound" } | { state: "open" } | { state: "paid"; product: "pro" | "credits" };

const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

/**
 * Статус сессии Checkout для страницы «после оплаты» — только чтобы показать, что
 * происходит. Ничего не начисляет: это делает webhook. Чужая сессия → notFound.
 */
export async function getCheckoutStatus(
  userId: string,
  sessionId: string,
): Promise<CheckoutStatus> {
  const config = stripeConfig();
  if (!config || !SESSION_ID.test(sessionId)) return { state: "notFound" };
  try {
    const session = await getStripe(config.secretKey).checkout.sessions.retrieve(sessionId);
    const owner = session.metadata?.user_id ?? session.client_reference_id;
    if (owner !== userId) return { state: "notFound" };
    if (session.status !== "complete" || session.payment_status === "unpaid") {
      return { state: "open" };
    }
    return { state: "paid", product: session.mode === "subscription" ? "pro" : "credits" };
  } catch {
    return { state: "notFound" };
  }
}
