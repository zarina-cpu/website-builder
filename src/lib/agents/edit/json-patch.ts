/**
 * Минимальный JSON Patch (RFC 6902): add | remove | replace | move.
 * Своя реализация вместо библиотеки: всего четыре операции, строгие ошибки
 * и защита от «__proto__». Документ не меняется — работаем с копией.
 */
export type JsonPatchOp =
  | { op: "add" | "replace"; path: string; value: unknown }
  | { op: "remove"; path: string }
  | { op: "move"; from: string; path: string };

export class JsonPatchError extends Error {
  constructor(
    message: string,
    readonly index: number,
  ) {
    super(message);
    this.name = "JsonPatchError";
  }
}

const FORBIDDEN_TOKENS = new Set(["__proto__", "constructor", "prototype"]);

/** "/pages/0/sections/2" → ["pages", "0", "sections", "2"] (с раскодированием ~1 и ~0). */
export function parsePointer(pointer: string): string[] {
  if (pointer === "") return [];
  if (!pointer.startsWith("/")) throw new Error(`Path must start with "/": ${pointer}`);
  return pointer
    .slice(1)
    .split("/")
    .map((t) => t.replace(/~1/g, "/").replace(/~0/g, "~"));
}

type Container = Record<string, unknown> | unknown[];

function isContainer(value: unknown): value is Container {
  return typeof value === "object" && value !== null;
}

/** Родитель и последний ключ пути; ошибка, если по пути нет объекта/массива. */
function locate(doc: unknown, tokens: string[]): { parent: Container; key: string } {
  if (tokens.length === 0) throw new Error("Changing the whole document is not allowed");
  for (const t of tokens) {
    if (FORBIDDEN_TOKENS.has(t)) throw new Error(`Forbidden key "${t}"`);
  }
  let node: unknown = doc;
  for (const t of tokens.slice(0, -1)) {
    if (!isContainer(node)) throw new Error(`Path not found at "${t}"`);
    node = Array.isArray(node) ? node[arrayIndex(node, t, false)] : node[t];
  }
  if (!isContainer(node)) throw new Error("Path not found");
  return { parent: node, key: tokens.at(-1)! };
}

function arrayIndex(array: unknown[], token: string, forAdd: boolean): number {
  if (forAdd && token === "-") return array.length;
  if (!/^(0|[1-9]\d*)$/.test(token)) throw new Error(`Bad array index "${token}"`);
  const index = Number(token);
  const max = forAdd ? array.length : array.length - 1;
  if (index > max) throw new Error(`Array index ${index} is out of range`);
  return index;
}

function hasOwn(obj: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function getValue(doc: unknown, tokens: string[]): unknown {
  const { parent, key } = locate(doc, tokens);
  if (Array.isArray(parent)) return parent[arrayIndex(parent, key, false)];
  if (!hasOwn(parent, key)) throw new Error(`Path not found: "${key}"`);
  return parent[key];
}

function removeValue(doc: unknown, tokens: string[]): unknown {
  const { parent, key } = locate(doc, tokens);
  if (Array.isArray(parent)) return parent.splice(arrayIndex(parent, key, false), 1)[0];
  if (!hasOwn(parent, key)) throw new Error(`Path not found: "${key}"`);
  const value = parent[key];
  delete parent[key];
  return value;
}

function addValue(doc: unknown, tokens: string[], value: unknown) {
  const { parent, key } = locate(doc, tokens);
  if (Array.isArray(parent)) parent.splice(arrayIndex(parent, key, true), 0, value);
  else parent[key] = value;
}

function replaceValue(doc: unknown, tokens: string[], value: unknown) {
  const { parent, key } = locate(doc, tokens);
  if (Array.isArray(parent)) parent[arrayIndex(parent, key, false)] = value;
  else {
    if (!hasOwn(parent, key)) throw new Error(`Path not found: "${key}"`);
    parent[key] = value;
  }
}

/** Применяет патч к копии документа. Ошибка в любой операции — исключение с её номером. */
export function applyJsonPatch<T>(doc: T, ops: readonly JsonPatchOp[]): T {
  const copy = structuredClone(doc);
  ops.forEach((op, index) => {
    try {
      const path = parsePointer(op.path);
      switch (op.op) {
        case "add":
          addValue(copy, path, structuredClone(op.value));
          break;
        case "replace":
          replaceValue(copy, path, structuredClone(op.value));
          break;
        case "remove":
          removeValue(copy, path);
          break;
        case "move": {
          const from = parsePointer(op.from);
          if (op.path.startsWith(`${op.from}/`)) throw new Error("Cannot move into itself");
          addValue(copy, path, removeValue(copy, from));
          break;
        }
      }
    } catch (error) {
      throw new JsonPatchError(
        `Operation ${index + 1} (${op.op} ${op.path}): ${(error as Error).message}`,
        index,
      );
    }
  });
  return copy;
}

export { getValue as getJsonPointerValue };
