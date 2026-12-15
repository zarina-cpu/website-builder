import { describe, expect, it } from "vitest";

import { uzLatinToCyrillic as t } from "./translit";

describe("uzLatinToCyrillic", () => {
  it.each([
    ["Oʻzbekiston", "Ўзбекистон"],
    ["O'zbekiston", "Ўзбекистон"],
    ["Toshkent", "Тошкент"],
    ["shahar", "шаҳар"],
    ["choy", "чой"],
    ["Yangi yil", "Янги йил"],
    ["yoʻl", "йўл"],
    ["yoshlar", "ёшлар"],
    ["yulduz", "юлдуз"],
    ["yer", "ер"],
    ["ertaga", "эртага"],
    ["poeziya", "поэзия"],
    ["maʼlumot", "маълумот"],
    ["gʻoya", "ғоя"],
    ["qahvaxona", "қаҳвахона"],
    ["Isʼhoq", "Исҳоқ"],
    ["SHAHAR", "ШАҲАР"],
    ["Har kuni 8:00 dan 22:00 gacha.", "Ҳар куни 8:00 дан 22:00 гача."],
    [
      "Bizga yozing: hello@tong.uz yoki https://t.me/tong",
      "Бизга ёзинг: hello@tong.uz ёки https://t.me/tong",
    ],
    ["'salom'", "'салом'"],
  ])("%s → %s", (latin, cyrillic) => {
    expect(t(latin)).toBe(cyrillic);
  });
});
