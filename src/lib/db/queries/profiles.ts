import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import {
  creditTransactions,
  FREE_SIGNUP_CREDITS,
  profiles,
  type AppLocaleValue,
  type Profile,
} from "@/lib/db/schema";

type NewUser = {
  id: string; // id пользователя Neon Auth
  email: string;
  name?: string | null;
  locale: AppLocaleValue;
};

/**
 * Возвращает профиль пользователя, а при первом входе создаёт его
 * с FREE_SIGNUP_CREDITS бесплатными кредитами.
 *
 * Безопасно вызывать на каждом запросе и параллельно:
 * INSERT … ON CONFLICT DO NOTHING + уникальный индекс на signup_bonus
 * гарантируют, что бонус начислится ровно один раз.
 */
export async function ensureProfile(user: NewUser): Promise<Profile> {
  const db = getDb();

  const existing = await db.query.profiles.findFirst({ where: eq(profiles.id, user.id) });
  if (existing) return existing;

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(profiles)
      .values({
        id: user.id,
        email: user.email,
        fullName: user.name || null,
        locale: user.locale,
        bonusCredits: FREE_SIGNUP_CREDITS,
      })
      .onConflictDoNothing({ target: profiles.id })
      .returning();

    if (created) {
      // Бонус за регистрацию записываем в журнал, только если он есть.
      if (FREE_SIGNUP_CREDITS > 0) {
        await tx.insert(creditTransactions).values({
          userId: created.id,
          delta: FREE_SIGNUP_CREDITS,
          bucket: "bonus",
          reason: "signup_bonus",
        });
      }
      return created;
    }

    // Профиль создал параллельный запрос — просто читаем его.
    const [row] = await tx.select().from(profiles).where(eq(profiles.id, user.id));
    return row;
  });
}

/** Профиль по id — для Route Handlers, где язык из URL недоступен (см. getSessionUser). */
export async function getProfile(userId: string): Promise<Profile | undefined> {
  return getDb().query.profiles.findFirst({ where: eq(profiles.id, userId) });
}

/** Баланс кредитов: сначала тратятся кредиты подписки, потом бонусные. */
export function creditBalance(profile: Pick<Profile, "planCredits" | "bonusCredits">) {
  return profile.planCredits + profile.bonusCredits;
}
