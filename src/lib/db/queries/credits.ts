import "server-only";

import { desc, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { creditTransactions } from "@/lib/db/schema";

/** Последние изменения баланса пользователя (журнал credit_transactions). */
export function listCreditTransactions(userId: string, limit = 20) {
  return getDb()
    .select({
      id: creditTransactions.id,
      delta: creditTransactions.delta,
      reason: creditTransactions.reason,
      createdAt: creditTransactions.createdAt,
    })
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, userId))
    .orderBy(desc(creditTransactions.createdAt))
    .limit(limit);
}
