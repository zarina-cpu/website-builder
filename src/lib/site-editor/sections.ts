import {
  fillUzCyrl,
  keepSiteLocales,
  SECTION_TYPES,
  SECTION_VARIANTS,
  siteSchema,
  type LocalizedText,
  type Section,
  type SectionType,
  type Site,
} from "@/lib/site-schema";

/**
 * Структура сайта вручную (шаг 9.6): показать / скрыть секцию, переставить, добавить из
 * каталога, удалить. Первый экран (hero) всегда первый, подвал (footer) — последний:
 * их нельзя двигать, скрывать и удалять, и по одному на страницу.
 */
export type SectionOp =
  | { op: "toggle"; sectionId: string; hidden: boolean }
  | { op: "move"; sectionId: string; direction: "up" | "down" }
  | { op: "add"; type: SectionType; afterSectionId?: string }
  | { op: "remove"; sectionId: string };

export type SectionOpError = "notFound" | "locked" | "exists" | "limit" | "invalid";
export type SectionOpResult =
  { ok: true; site: Site; sectionId: string } | { ok: false; error: SectionOpError };

export const MAX_SECTIONS = 20;
/** Сколько раз ставить можно только один раз на страницу. */
const SINGLE: readonly SectionType[] = ["hero", "footer"];

/** Типы, которые можно добавить из каталога. */
export const CATALOG_TYPES: readonly SectionType[] = SECTION_TYPES;

const t = (ru: string, en: string, uz: string): LocalizedText => ({ ru, en, uz });

/** Нейтральное фото-заглушка (цветовые образцы) — пользователь заменит своим. */
const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=900&q=80";
const placeholder = () => ({
  url: PLACEHOLDER_IMAGE,
  alt: t(
    "Заглушка — замените картинку",
    "Placeholder — replace the image",
    "Vaqtinchalik rasm — almashtiring",
  ),
});

/**
 * Готовая секция каждого типа с понятными текстами-заглушками на ru / en / uz (uz-Cyrl — из uz).
 * `anchor` — на что ведут кнопки (id секции контактов или первого экрана).
 */
export function defaultSection(type: SectionType, id: string, anchor: string): Section {
  const href = `#${anchor}`;
  const base = { id, type, variant: SECTION_VARIANTS[type][0] } as const;
  const title = (ru: string, en: string, uz: string) => t(ru, en, uz);
  const item3 = <T>(make: (n: number) => T) => [1, 2, 3].map(make);
  switch (type) {
    case "hero":
      return {
        ...base,
        type,
        variant: "centered",
        props: {
          title: title("Заголовок первого экрана", "Hero headline", "Birinchi ekran sarlavhasi"),
          subtitle: t(
            "Коротко о том, что вы предлагаете",
            "A short line about what you offer",
            "Nima taklif qilishingiz haqida qisqacha",
          ),
          primaryCta: { label: t("Связаться", "Contact us", "Bogʻlanish"), href },
        },
      };
    case "features":
      return {
        ...base,
        type,
        variant: "grid",
        props: {
          title: title("Наши преимущества", "Our advantages", "Bizning afzalliklarimiz"),
          items: item3((n) => ({
            icon: (["star", "zap", "heart"] as const)[n - 1]!,
            title: t(`Преимущество ${n}`, `Advantage ${n}`, `Afzallik ${n}`),
            text: t(
              "Опишите, чем это полезно клиенту",
              "Describe how this helps the customer",
              "Bu mijozga qanday foyda keltirishini yozing",
            ),
          })),
        },
      };
    case "about":
      return {
        ...base,
        type,
        variant: "text-image",
        props: {
          title: title("О нас", "About us", "Biz haqimizda"),
          text: t(
            "Расскажите о себе и своём деле: чем вы занимаетесь и почему вам стоит доверять.",
            "Tell about yourself and your business: what you do and why you can be trusted.",
            "Oʻzingiz va ishingiz haqida yozing: nima bilan shugʻullanasiz va nega sizga ishonish mumkin.",
          ),
          image: placeholder(),
        },
      };
    case "services":
      return {
        ...base,
        type,
        variant: "cards",
        props: {
          title: title("Услуги", "Services", "Xizmatlar"),
          items: item3((n) => ({
            title: t(`Услуга ${n}`, `Service ${n}`, `Xizmat ${n}`),
            text: t(
              "Короткое описание услуги",
              "A short description of the service",
              "Xizmatning qisqacha tavsifi",
            ),
          })),
        },
      };
    case "pricing":
      return {
        ...base,
        type,
        variant: "cards",
        props: {
          title: title("Тарифы", "Pricing", "Tariflar"),
          plans: [1, 2].map((n) => ({
            name: t(`Тариф ${n}`, `Plan ${n}`, `Tarif ${n}`),
            price: t("— сум", "—", "— soʻm"),
            features: [
              t("Что входит", "What is included", "Nimalar kiradi"),
              t("Ещё одно условие", "Another condition", "Yana bir shart"),
            ],
          })),
        },
      };
    case "testimonials":
      return {
        ...base,
        type,
        variant: "grid",
        props: {
          title: title("Отзывы", "Testimonials", "Fikrlar"),
          items: [1, 2].map((n) => ({
            quote: t(
              "Здесь будет отзыв вашего клиента.",
              "Your customer's review goes here.",
              "Bu yerda mijozingiz fikri boʻladi.",
            ),
            author: t(`Клиент ${n}`, `Customer ${n}`, `Mijoz ${n}`),
          })),
        },
      };
    case "gallery":
      return {
        ...base,
        type,
        variant: "grid",
        props: {
          title: title("Галерея", "Gallery", "Galereya"),
          images: [placeholder(), placeholder(), placeholder()],
        },
      };
    case "projects":
      return {
        ...base,
        type,
        variant: "grid",
        props: {
          title: title("Проекты", "Projects", "Loyihalar"),
          items: [1, 2].map((n) => ({
            title: t(`Проект ${n}`, `Project ${n}`, `Loyiha ${n}`),
            description: t(
              "Коротко о проекте и результате",
              "A few words about the project and the result",
              "Loyiha va natija haqida qisqacha",
            ),
            image: placeholder(),
          })),
        },
      };
    case "team":
      return {
        ...base,
        type,
        variant: "grid",
        props: {
          title: title("Команда", "Team", "Jamoa"),
          members: [1, 2].map((n) => ({
            name: t(`Сотрудник ${n}`, `Team member ${n}`, `Xodim ${n}`),
            role: t("Должность", "Role", "Lavozim"),
          })),
        },
      };
    case "faq":
      return {
        ...base,
        type,
        variant: "accordion",
        props: {
          title: title("Частые вопросы", "FAQ", "Koʻp beriladigan savollar"),
          items: item3((n) => ({
            question: t(`Вопрос ${n}?`, `Question ${n}?`, `Savol ${n}?`),
            answer: t("Ответ на вопрос.", "The answer.", "Savolga javob."),
          })),
        },
      };
    case "cta":
      return {
        ...base,
        type,
        variant: "banner",
        props: {
          title: title("Готовы начать?", "Ready to start?", "Boshlashga tayyormisiz?"),
          text: t(
            "Напишите нам — ответим в ближайшее время.",
            "Write to us — we will reply soon.",
            "Bizga yozing — tez orada javob beramiz.",
          ),
          cta: { label: t("Связаться", "Contact us", "Bogʻlanish"), href },
        },
      };
    case "contact":
      return {
        ...base,
        type,
        variant: "simple",
        props: {
          title: title("Контакты", "Contact", "Aloqa"),
          text: t(
            "Свяжитесь с нами любым удобным способом.",
            "Get in touch in any way you like.",
            "Biz bilan qulay usulda bogʻlaning.",
          ),
          address: t("Адрес вашей компании", "Your company address", "Kompaniyangiz manzili"),
          hours: t("Пн–Пт 9:00–18:00", "Mon–Fri 9:00–18:00", "Du–Ju 9:00–18:00"),
        },
      };
    case "footer":
      return {
        ...base,
        type,
        variant: "simple",
        props: {
          copyright: t(
            "© Все права защищены",
            "© All rights reserved",
            "© Barcha huquqlar himoyalangan",
          ),
        },
      };
    default: {
      const unknown: never = type;
      return unknown;
    }
  }
}

function newId(type: SectionType, taken: Set<string>) {
  for (let n = 1; ; n++) {
    const id = `${type}_${n}`;
    if (!taken.has(id)) return id;
  }
}

/** Применяет операцию к копии сайта; результат проходит siteSchema целиком. */
export function applySectionOp(site: Site, op: SectionOp): SectionOpResult {
  const copy = structuredClone(site);
  const find = (id: string) => {
    for (const page of copy.pages) {
      const index = page.sections.findIndex((s) => s.id === id);
      if (index >= 0) return { sections: page.sections, index };
    }
    return null;
  };
  const isFixed = (s: Section) => SINGLE.includes(s.type);
  let resultId: string;

  if (op.op === "add") {
    if (!CATALOG_TYPES.includes(op.type)) return { ok: false, error: "invalid" };
    const sections = copy.pages[0]!.sections;
    if (sections.length >= MAX_SECTIONS) return { ok: false, error: "limit" };
    if (SINGLE.includes(op.type) && sections.some((s) => s.type === op.type)) {
      return { ok: false, error: "exists" };
    }
    const taken = new Set(copy.pages.flatMap((p) => [p.id, ...p.sections.map((s) => s.id)]));
    const id = newId(op.type, taken);
    const anchor = sections.find((s) => s.type === "contact")?.id ?? sections[0]?.id ?? id;
    const section = defaultSection(op.type, id, anchor);
    const first = sections[0]?.type === "hero" ? 1 : 0;
    const last = sections.at(-1)?.type === "footer" ? sections.length - 1 : sections.length;
    let at: number;
    if (op.type === "hero") at = 0;
    else if (op.type === "footer") at = sections.length;
    else {
      const after = op.afterSectionId ? find(op.afterSectionId) : null;
      at = Math.min(
        Math.max(after && after.sections === sections ? after.index + 1 : last, first),
        last,
      );
    }
    sections.splice(at, 0, section);
    resultId = id;
  } else {
    const found = find(op.sectionId);
    if (!found) return { ok: false, error: "notFound" };
    const { sections, index } = found;
    const section = sections[index]!;
    if (isFixed(section)) return { ok: false, error: "locked" };
    resultId = section.id;
    if (op.op === "toggle") {
      if (op.hidden) section.hidden = true;
      else delete section.hidden;
    } else if (op.op === "remove") {
      sections.splice(index, 1);
    } else {
      const to = op.direction === "up" ? index - 1 : index + 1;
      const target = sections[to];
      if (!target || isFixed(target)) return { ok: false, error: "locked" };
      sections[index] = target;
      sections[to] = section;
    }
  }

  const parsed = siteSchema.safeParse(keepSiteLocales(fillUzCyrl(copy)));
  return parsed.success
    ? { ok: true, site: parsed.data, sectionId: resultId }
    : { ok: false, error: "invalid" };
}
