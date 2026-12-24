/**
 * Тарифы и лимиты — единственное место, где заданы цифры (PRD / SPEC).
 * Реальные цены в Stripe (STRIPE_PRICE_*) должны совпадать с этими значениями (шаг 7.1).
 */
export { FREE_SIGNUP_CREDITS } from "@/lib/db/schema";

/** Pro: цена в долларах в месяц и кредиты на каждый период (не переносятся). */
export const PRO_PRICE_USD = 19;
export const PRO_PERIOD_CREDITS = 500;

/** Пакет кредитов: цена и количество (не сгорают). */
export const PACK_PRICE_USD = 9;
export const PACK_CREDITS = 200;

/** Кредиты — единая валюта AI: сколько списывается за новый сайт и за удачную правку в чате. */
export const SITE_GENERATION_COST = 10;
export const CHAT_EDIT_COST = 1;
