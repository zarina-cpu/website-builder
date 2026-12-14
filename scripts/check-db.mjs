// Проверяет подключение к Neon: Postgres и Neon Auth. Запуск: npm run db:check
// Значения секретов НЕ выводятся.
import pg from "pg";

let failed = false;
const ok = (msg) => console.log(`✓ ${msg}`);
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  failed = true;
};

// 1. Postgres
const url = process.env.DATABASE_URL;
if (!url) {
  fail("DATABASE_URL не задан (выполните `neon env pull` или заполните .env.local)");
} else {
  // sslmode=verify-full — то же, что pg делает для require, но без предупреждения.
  const connectionString = url.replace(
    /sslmode=(prefer|require|verify-ca)\b/,
    "sslmode=verify-full",
  );
  const client = new pg.Client({ connectionString });
  try {
    await client.connect();
    const { rows } = await client.query(
      "select current_database() as db, split_part(version(), ' ', 2) as version",
    );
    ok(`Postgres ${rows[0].version} подключён (база ${rows[0].db}, хост ${new URL(url).hostname})`);
  } catch (error) {
    fail(`Postgres недоступен: ${error.message}`);
  } finally {
    await client.end().catch(() => {});
  }
}

// 2. Neon Auth
const authUrl = process.env.NEON_AUTH_BASE_URL?.replace(/\/+$/, "");
if (!authUrl) {
  fail("NEON_AUTH_BASE_URL не задан (включите Auth: `neon deploy`)");
} else {
  try {
    const res = await fetch(`${authUrl}/ok`);
    if (res.ok) ok("Neon Auth отвечает");
    else fail(`Neon Auth ответил ${res.status}`);
  } catch (error) {
    fail(`Neon Auth недоступен: ${error.cause?.code ?? error.message}`);
  }
}

if (!process.env.NEON_AUTH_COOKIE_SECRET || process.env.NEON_AUTH_COOKIE_SECRET.length < 32) {
  fail("NEON_AUTH_COOKIE_SECRET не задан или короче 32 символов");
} else {
  ok("NEON_AUTH_COOKIE_SECRET задан");
}

if (failed) {
  console.error(
    "\nПодключение к Neon НЕ настроено. Проверьте .env.local (образец — .env.example).",
  );
  process.exit(1);
}
console.log("\nNeon подключён ✓");
