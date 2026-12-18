import { z } from "zod";

/**
 * JSON-схема ответа для Gemini (responseSchema), упрощённая под ограничения модели.
 *
 * Gemini превращает схему в «автомат» для генерации, и каждое ограничение длины
 * (maxLength, maxItems), регулярное выражение или формат умножает число его
 * состояний. Схема плана бизнес-сайта (до 12 секций, тексты на нескольких языках)
 * упиралась в лимит: «schema produces a constraint that has too many states».
 *
 * Поэтому модели отдаём только форму ответа (типы, обязательные поля, enum),
 * а лимиты — подсказкой в description. Строгая проверка не теряется: invokeAgent
 * проверяет каждый ответ исходной Zod-схемой и при ошибках просит модель исправить.
 */
export function geminiResponseSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: "draft-7", io: "input", unrepresentable: "any" });
  const result = simplify(json) as Record<string, unknown>;
  delete result.$schema;
  return result;
}

/** Ключи, которые убираем из схемы для модели. */
const DROPPED = ["maxLength", "minLength", "maxItems", "minItems", "pattern", "format"] as const;

function simplify(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(simplify);
  if (!node || typeof node !== "object") return node;

  const source = node as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if ((DROPPED as readonly string[]).includes(key)) continue;
    // properties — словарь имён полей, а не схема: имена не трогаем, значения упрощаем.
    result[key] =
      key === "properties" && value && typeof value === "object"
        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, simplify(v)]))
        : simplify(value);
  }

  const hint = limitHint(source);
  if (hint) {
    result.description = result.description ? `${String(result.description)} (${hint})` : hint;
  }
  return result;
}

/** Подсказка о снятых лимитах: «up to 60 characters», «3-12 items». */
function limitHint(node: Record<string, unknown>): string | undefined {
  if (typeof node.maxLength === "number") return `up to ${node.maxLength} characters`;
  const min = typeof node.minItems === "number" ? node.minItems : undefined;
  const max = typeof node.maxItems === "number" ? node.maxItems : undefined;
  if (min !== undefined && max !== undefined) return `${min}-${max} items`;
  if (max !== undefined) return `up to ${max} items`;
  if (min !== undefined && min > 0) return `at least ${min} items`;
  if (typeof node.pattern === "string") return `must match /${node.pattern}/`;
  return undefined;
}
