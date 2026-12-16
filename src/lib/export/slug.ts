/** Кириллица (русская и узбекская) → латиница для имени репозитория и пакета. */
const CYR: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  ў: "o",
  қ: "q",
  ғ: "g",
  ҳ: "h",
};

/** Максимальная длина имени (имя репозитория GitHub — до 100 символов). */
const MAX_SLUG = 60;

/**
 * Имя проекта → slug для package.json, имени репозитория и ZIP: латиница, цифры, дефисы.
 * «Кофейня «Утро»» → "kofeynya-utro". Пусто — запасное имя.
 */
export function projectSlug(name: string, fallback = "my-website"): string {
  const latin = [...name.toLowerCase()].map((ch) => CYR[ch] ?? ch).join("");
  const slug = latin
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG)
    .replace(/-+$/, "");
  return slug || fallback;
}
