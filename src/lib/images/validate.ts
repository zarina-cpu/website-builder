/**
 * Проверка загружаемых картинок (шаг 9.5). Тип определяем по первым байтам, а не по
 * имени или заголовку — их подделать легко. SVG не принимаем: в нём может быть скрипт.
 */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // у Vercel тело запроса — до 4,5 МБ

export type ImageKind = {
  mime: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  ext: string;
};

export type ImageCheck =
  { ok: true; kind: ImageKind } | { ok: false; error: "empty" | "tooLarge" | "unsupportedType" };

const startsWith = (b: Uint8Array, sig: number[], offset = 0) =>
  sig.every((v, i) => b[offset + i] === v);

export function sniffImage(bytes: Uint8Array): ImageKind | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", ext: "png" };
  }
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38]) && (bytes[4] === 0x37 || bytes[4] === 0x39)) {
    return { mime: "image/gif", ext: "gif" };
  }
  // RIFF....WEBP
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export function checkImage(bytes: Uint8Array): ImageCheck {
  if (bytes.byteLength === 0) return { ok: false, error: "empty" };
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { ok: false, error: "tooLarge" };
  const kind = sniffImage(bytes);
  return kind ? { ok: true, kind } : { ok: false, error: "unsupportedType" };
}
