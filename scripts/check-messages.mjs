// Проверяет, что во всех файлах messages/*.json одинаковый набор ключей
// и нет пустых строк. Эталон — messages/ru.json. Запуск: npm run i18n:check
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const DIR = "messages";
const REFERENCE = "ru.json";

function flatten(obj, prefix = "") {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === "object" ? flatten(value, path) : [[path, value]];
  });
}

const load = (file) => new Map(flatten(JSON.parse(readFileSync(join(DIR, file), "utf8"))));
const reference = load(REFERENCE);
let errors = 0;

for (const file of readdirSync(DIR).filter((f) => f.endsWith(".json"))) {
  const current = load(file);
  for (const key of reference.keys()) {
    if (!current.has(key)) {
      console.error(`✗ ${file}: нет ключа "${key}"`);
      errors++;
    }
  }
  for (const [key, value] of current) {
    if (!reference.has(key)) {
      console.error(`✗ ${file}: лишний ключ "${key}" (его нет в ${REFERENCE})`);
      errors++;
    } else if (typeof value !== "string" || value.trim() === "") {
      console.error(`✗ ${file}: пустое значение "${key}"`);
      errors++;
    }
  }
}

if (errors) {
  console.error(`\nНайдено проблем: ${errors}`);
  process.exit(1);
}
console.log(`✓ Переводы в порядке: ${reference.size} ключей во всех файлах ${DIR}/`);
