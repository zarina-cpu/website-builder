/**
 * Детерминированная транслитерация узбекского: латиница (uz) → кириллица (uz-Cyrl).
 * Тексты uz-Cyrl не пишет AI — они всегда получаются отсюда, поэтому совпадают с uz.
 *
 * Правила (официальная таблица соответствия алфавитов):
 *  - oʻ → ў, gʻ → ғ (апостроф может быть ʻ ‘ ' ` ’);
 *  - sh → ш, ch → ч, yo → ё, yu → ю, ya → я, ye → е; «yoʻ» → йў;
 *  - e в начале слова и после гласной → э, иначе е;
 *  - ʼ (тутуқ белгиси) → ъ; sʼh → сҳ (Isʼhoq → Исҳоқ);
 *  - q → қ, h → ҳ, x → х, j → ж, y → й.
 * Ограничение: русские заимствования с ц/щ/ь (sentyabr → сентябр) не восстанавливаются.
 * Ссылки, email, слова с цифрами и точками не трогаем.
 */

const O_APOSTROPHES = "ʻ‘'`’";
const MODIFIER_APOSTROPHES = "ʼ’'";
const VOWELS = new Set("aeiouoʻ".split(""));

const SINGLE: Record<string, string> = {
  a: "а",
  b: "б",
  d: "д",
  f: "ф",
  g: "г",
  h: "ҳ",
  i: "и",
  j: "ж",
  k: "к",
  l: "л",
  m: "м",
  n: "н",
  o: "о",
  p: "п",
  q: "қ",
  r: "р",
  s: "с",
  t: "т",
  u: "у",
  v: "в",
  x: "х",
  y: "й",
  z: "з",
  c: "с",
  w: "в",
};

/** Слова, которые оставляем как есть: ссылки, email, «слова» с цифрами или точками. */
const KEEP_AS_IS = /^(https?:\/\/|www\.)|@|\d|\.\w/i;

export function uzLatinToCyrillic(text: string): string {
  // Делим на «слова» (буквы + апострофы внутри) и всё остальное.
  return text.replace(/[A-Za-zʻ‘'`’ʼ]+(?:[.@/:][^\s]*)?/g, (token) =>
    KEEP_AS_IS.test(token) ? token : transliterateWord(token),
  );
}

function transliterateWord(word: string): string {
  const lower = word.toLowerCase();
  let out = "";
  let i = 0;
  let prevWasVowel = false;

  while (i < lower.length) {
    const ch = lower[i]!;
    const next = lower[i + 1] ?? "";
    const next2 = lower[i + 2] ?? "";
    let piece: string;
    let step = 1;
    let isVowel = false;

    if ((ch === "o" || ch === "g") && next && O_APOSTROPHES.includes(next)) {
      piece = ch === "o" ? "ў" : "ғ";
      step = 2;
      isVowel = ch === "o";
    } else if (ch === "y" && next === "o" && next2 && O_APOSTROPHES.includes(next2)) {
      piece = "й"; // yoʻl → йўл
    } else if (ch === "s" && MODIFIER_APOSTROPHES.includes(next) && next2 === "h") {
      piece = "сҳ"; // Isʼhoq → Исҳоқ
      step = 3;
    } else if (ch === "s" && next === "h") {
      piece = "ш";
      step = 2;
    } else if (ch === "c" && next === "h") {
      piece = "ч";
      step = 2;
    } else if (ch === "y" && (next === "o" || next === "u" || next === "a" || next === "e")) {
      piece = { o: "ё", u: "ю", a: "я", e: "е" }[next]!;
      step = 2;
      isVowel = true;
    } else if (ch === "e") {
      piece = i === 0 || prevWasVowel ? "э" : "е";
      isVowel = true;
    } else if (MODIFIER_APOSTROPHES.includes(ch) || O_APOSTROPHES.includes(ch)) {
      // Апостроф в начале/конце слова — это кавычка, а не тутуқ белгиси.
      piece = i === 0 || i === lower.length - 1 ? ch : "ъ";
    } else {
      piece = SINGLE[ch] ?? ch;
      isVowel = VOWELS.has(ch);
    }

    out += piece;
    prevWasVowel = isVowel;
    i += step;
  }

  return restoreCase(word, out);
}

/** Сохраняем регистр: «Toshkent» → «Тошкент», «SHAHAR» → «ШАҲАР». */
function restoreCase(source: string, result: string): string {
  const letters = source.replace(/[^A-Za-z]/g, "");
  if (letters.length > 1 && letters === letters.toUpperCase()) return result.toUpperCase();
  if (/^[A-Z]/.test(source)) return result.charAt(0).toUpperCase() + result.slice(1);
  return result;
}
