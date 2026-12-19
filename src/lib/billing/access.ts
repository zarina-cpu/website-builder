import type { Profile } from "@/lib/db/schema";

/**
 * Доступен ли пользователю AI (чат правок): тариф Pro или остались кредиты (пакет, подписка,
 * бонус прежних лет). Бесплатный тариф без кредитов — только ручной конструктор.
 * Новая генерация отдельно требует хотя бы 1 кредит (`startGeneration`).
 */
export function canUseAi(profile: Pick<Profile, "plan" | "planCredits" | "bonusCredits">) {
  return profile.plan === "pro" || profile.planCredits + profile.bonusCredits > 0;
}
