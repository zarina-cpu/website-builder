import "server-only";

import { eq, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { creditTransactions, profiles } from "@/lib/db/schema";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
export type CreditBucket = "plan" | "bonus";
export type Charge = { bucket: CreditBucket; amount: number };

/**
 * Откуда списать amount кредитов: сначала подписка (plan), потом бонусные — при нехватке
 * из одного «кошелька» остаток берётся из другого. null — кредитов не хватает.
 */
export function splitCharge(
  balance: { planCredits: number; bonusCredits: number },
  amount: number,
): Charge[] | null {
  if (balance.planCredits + balance.bonusCredits < amount) return null;
  const plan = Math.min(balance.planCredits, amount);
  const charges: Charge[] = [
    { bucket: "plan", amount: plan },
    { bucket: "bonus", amount: amount - plan },
  ];
  return charges.filter((c) => c.amount > 0);
}

function change(bucket: CreditBucket, delta: number) {
  return bucket === "plan"
    ? { planCredits: sql`${profiles.planCredits} + ${delta}` }
    : { bonusCredits: sql`${profiles.bonusCredits} + ${delta}` };
}

/** Списание с записью в журнал. Профиль должен быть заблокирован (FOR UPDATE). */
export async function chargeCredits(
  tx: Tx,
  userId: string,
  charges: Charge[],
  reason: "generation" | "chat_edit",
  generationId?: string,
) {
  for (const { bucket, amount } of charges) {
    await tx.update(profiles).set(change(bucket, -amount)).where(eq(profiles.id, userId));
    await tx
      .insert(creditTransactions)
      .values({ userId, delta: -amount, bucket, reason, generationId });
  }
}

/** Возврат в тот же «кошелёк» с записью в журнал. */
export async function refundCredits(
  tx: Tx,
  userId: string,
  bucket: CreditBucket,
  amount: number,
  generationId: string,
) {
  await tx.update(profiles).set(change(bucket, amount)).where(eq(profiles.id, userId));
  await tx
    .insert(creditTransactions)
    .values({ userId, delta: amount, bucket, reason: "refund", generationId });
}
