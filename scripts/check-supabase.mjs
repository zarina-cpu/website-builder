// Проверяет подключение к Supabase с ключами из .env.local.
// Запуск: npm run supabase:check
// Значения ключей НЕ выводятся — только результат проверки.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;

let failed = false;
const ok = (msg) => console.log(`✓ ${msg}`);
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  failed = true;
};

async function ping(path, key) {
  try {
    const res = await fetch(`${url}${path}`, { headers: { apikey: key } });
    return res.status;
  } catch (error) {
    return `сеть недоступна (${error.cause?.code ?? error.message})`;
  }
}

if (!url || !/^https:\/\/.+/.test(url)) {
  fail("NEXT_PUBLIC_SUPABASE_URL не задан или не начинается с https:// (заполните .env.local)");
} else {
  ok(`URL проекта: ${url}`);

  if (!publishableKey) {
    fail("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY не задан");
  } else {
    if (publishableKey.startsWith("sb_secret_")) {
      fail(
        "В NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY вставлен СЕКРЕТНЫЙ ключ! Его нельзя отдавать в браузер.",
      );
    }
    const status = await ping("/auth/v1/health", publishableKey);
    if (status === 200) ok("Publishable-ключ работает (Auth отвечает)");
    else fail(`Publishable-ключ не прошёл проверку: ответ ${status}`);
  }

  if (!secretKey) {
    fail("SUPABASE_SECRET_KEY не задан");
  } else {
    if (secretKey.startsWith("sb_publishable_")) {
      fail("В SUPABASE_SECRET_KEY вставлен publishable-ключ, нужен secret (sb_secret_...)");
    }
    const status = await ping("/rest/v1/", secretKey);
    if (status === 200) ok("Secret-ключ работает (доступ к базе есть)");
    else fail(`Secret-ключ не прошёл проверку: ответ ${status}`);
  }
}

if (failed) {
  console.error(
    "\nПодключение к Supabase НЕ настроено. Проверьте .env.local (образец — .env.example).",
  );
  process.exit(1);
}
console.log("\nSupabase подключён ✓");
