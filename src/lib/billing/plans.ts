/**
 * Тарифы и лимиты — единственное место, где заданы цифры (PRD / SPEC).
 * Реальные цены в Stripe (STRIPE_PRICE_*) должны совпадать с этими значениями (шаг 7.1).
 */
export { FREE_SIGNUP_CREDITS } from "@/lib/db/schema";

/** Pro: цена в долларах в месяц и кредиты на каждый период (не переносятся). */
export const PRO_PRICE_USD = 19;
export const PRO_PERIOD_CREDITS = 50;

/** Пакет кредитов: цена и количество (не сгорают). */
export const PACK_PRICE_USD = 9;
export const PACK_CREDITS = 20;

/** Бесплатные правки через AI-чат в день. */
export const DAILY_CHAT_EDITS = { free: 30, pro: 300 } as const;
