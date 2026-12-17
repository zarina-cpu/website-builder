/**
 * npm run stripe:setup — создаёт в Stripe товары и цены из src/lib/stripe/products.ts
 * (Pro и пакет кредитов) и записывает их id в .env.local (STRIPE_PRICE_PRO / _CREDITS).
 * Заодно настраивает кабинет Stripe для управления подпиской (Customer Portal).
 * Повторный запуск ничего не дублирует: цены ищутся по lookup_key. Если цена в plans.ts
 * изменилась — создаётся новая цена, и lookup_key переходит к ней.
 * Работает только с тестовыми ключами (sk_test_…), если не передать --live.
 */
import { readFileSync, writeFileSync } from "node:fs";

import Stripe from "stripe";

import {
  findPortalConfiguration,
  PORTAL_CONFIG_APP,
  PORTAL_FEATURES,
} from "../src/lib/stripe/portal";
import { BILLING_PRODUCTS, CURRENCY } from "../src/lib/stripe/products";

const ENV_FILE = ".env.local";
const key = process.env.STRIPE_SECRET_KEY?.trim();
if (!key) fail("STRIPE_SECRET_KEY не задан в .env.local");
const live = !/^(sk|rk)_test_/.test(key);
if (live && !process.argv.includes("--live")) {
  fail("Это не тестовый ключ. Для боевого режима запустите с --live (осторожно: реальные цены).");
}

const stripe = new Stripe(key);
const ids: Record<string, string> = {};

for (const def of Object.values(BILLING_PRODUCTS)) {
  const found = await stripe.prices.list({ lookup_keys: [def.lookupKey], active: true, limit: 1 });
  const current = found.data[0];
  const matches =
    current &&
    current.unit_amount === def.unitAmount &&
    current.currency === CURRENCY &&
    (current.recurring?.interval ?? null) === def.interval;

  if (matches) {
    ids[def.envKey] = current.id;
    console.log(`✓ ${def.name}: цена уже есть (${current.id})`);
    continue;
  }

  const productId =
    typeof current?.product === "string"
      ? current.product
      : (
          await stripe.products.create({
            name: def.name,
            description: def.description,
            metadata: { app: "ai-website-builder", lookup_key: def.lookupKey },
          })
        ).id;

  const price = await stripe.prices.create({
    product: productId,
    currency: CURRENCY,
    unit_amount: def.unitAmount,
    lookup_key: def.lookupKey,
    transfer_lookup_key: Boolean(current),
    ...(def.interval ? { recurring: { interval: def.interval } } : {}),
  });
  if (current) await stripe.prices.update(current.id, { active: false });
  ids[def.envKey] = price.id;
  console.log(`+ ${def.name}: ${current ? "новая цена" : "создан товар и цена"} (${price.id})`);
}

// Кабинет Stripe для управления подпиской (Customer Portal) — своя настройка, без дублей.
const portal = await findPortalConfiguration(stripe);
if (portal) {
  await stripe.billingPortal.configurations.update(portal, { features: PORTAL_FEATURES });
  console.log(`✓ Кабинет подписки: настройка обновлена (${portal})`);
} else {
  const created = await stripe.billingPortal.configurations.create({
    features: PORTAL_FEATURES,
    metadata: { app: PORTAL_CONFIG_APP },
  });
  console.log(`+ Кабинет подписки: создана настройка (${created.id})`);
}

let env = readFileSync(ENV_FILE, "utf8");
for (const [name, value] of Object.entries(ids)) {
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=.*$`, "m");
  env = re.test(env) ? env.replace(re, line) : `${env.replace(/\n*$/, "\n")}${line}\n`;
}
writeFileSync(ENV_FILE, env);
console.log(`\nГотово (${live ? "БОЕВОЙ" : "тестовый"} режим). id цен записаны в ${ENV_FILE}.`);
console.log("Перезапустите dev-сервер, чтобы он их увидел.");

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}
