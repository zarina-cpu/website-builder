import "server-only";

import { and, desc, eq, gte, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { generations, payments, profiles, projects } from "@/lib/db/schema";

/*
 * Запросы админки — единственное место, где данные читаются по ВСЕМ пользователям.
 * Вызывать только после проверки isAdmin() (src/lib/admin/access.ts) на сервере.
 * Только чтение: админка ничего не меняет в базе.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Сводка: пользователи, Pro, выручка, генерации. */
export async function getAdminSummary(now = new Date()) {
  const db = getDb();
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const monthAgo = new Date(now.getTime() - 30 * DAY);

  const [users, revenue, gens] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        newThisWeek: sql<number>`count(*) filter (where ${profiles.createdAt} >= ${weekAgo})::int`,
        pro: sql<number>`count(*) filter (where ${profiles.plan} = 'pro')::int`,
      })
      .from(profiles),
    db
      .select({
        currency: payments.currency,
        total: sql<number>`coalesce(sum(${payments.amount}), 0)::int`,
        month: sql<number>`coalesce(sum(${payments.amount}) filter (where ${payments.createdAt} >= ${monthAgo}), 0)::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(payments)
      .where(eq(payments.status, "paid"))
      .groupBy(payments.currency),
    db
      .select({
        succeeded: sql<number>`count(*) filter (where ${generations.status} = 'succeeded')::int`,
        failed: sql<number>`count(*) filter (where ${generations.status} = 'failed')::int`,
      })
      .from(generations)
      .where(and(eq(generations.kind, "site"), gte(generations.startedAt, weekAgo))),
  ]);

  return {
    users: users[0] ?? { total: 0, newThisWeek: 0, pro: 0 },
    revenue,
    generationsWeek: gens[0] ?? { succeeded: 0, failed: 0 },
  };
}

/** Последние платежи всех пользователей. */
export function listRecentPayments(limit = 50) {
  return getDb()
    .select({
      id: payments.id,
      email: profiles.email,
      kind: payments.kind,
      amount: payments.amount,
      currency: payments.currency,
      status: payments.status,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(profiles, eq(profiles.id, payments.userId))
    .orderBy(desc(payments.createdAt))
    .limit(limit);
}

/** Пользователи: новые сверху, с тарифом, балансом и числом проектов. */
export function listUsers(limit = 100) {
  return getDb()
    .select({
      id: profiles.id,
      email: profiles.email,
      plan: profiles.plan,
      planCredits: profiles.planCredits,
      bonusCredits: profiles.bonusCredits,
      createdAt: profiles.createdAt,
      // Имена колонок — явно с таблицами: в подзапросе Drizzle пишет их без префикса.
      projects: sql<number>`(select count(*)::int from "projects" p where p."user_id" = "profiles"."id" and p."deleted_at" is null)`,
    })
    .from(profiles)
    .orderBy(desc(profiles.createdAt))
    .limit(limit);
}

/** Последние генерации сайтов: кто, проект, итог, запросы к AI, длительность. */
export function listRecentGenerations(limit = 30) {
  return getDb()
    .select({
      id: generations.id,
      email: profiles.email,
      projectName: projects.name,
      status: generations.status,
      error: generations.error,
      aiRequests: generations.aiRequests,
      startedAt: generations.startedAt,
      finishedAt: generations.finishedAt,
    })
    .from(generations)
    .innerJoin(profiles, eq(profiles.id, generations.userId))
    .innerJoin(projects, eq(projects.id, generations.projectId))
    .where(eq(generations.kind, "site"))
    .orderBy(desc(generations.startedAt))
    .limit(limit);
}
