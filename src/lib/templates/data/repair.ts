import type { SiteInput } from "@/lib/site-schema";

import { cta, pic, tx } from "../helpers";

/** Сайт строительной / ремонтной компании. */
export const repairTemplate = {
  schemaVersion: 1,
  type: "business",
  locales: ["ru", "en", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
  brand: { name: tx("Мастер Дом", "Master Home", "Usta Uy") },
  meta: {
    title: tx(
      "Мастер Дом — ремонт квартир под ключ",
      "Master Home — turnkey apartment renovation",
      "Usta Uy — kvartiralarni kalitli taʼmirlash",
    ),
    description: tx(
      "Ремонт и отделка квартир и офисов в срок и по смете. Гарантия 3 года.",
      "Renovation and finishing of flats and offices on time and on budget. 3-year warranty.",
      "Kvartira va ofislarni oʻz muddatida va smeta boʻyicha taʼmirlash. 3 yil kafolat.",
    ),
  },
  theme: {
    colors: {
      primary: "#c2410c",
      primaryForeground: "#ffffff",
      secondary: "#f4f1ee",
      accent: "#1f2937",
      background: "#ffffff",
      foreground: "#1c1917",
      muted: "#faf8f6",
      mutedForeground: "#57534e",
      border: "#e7e2dd",
    },
    fonts: { heading: "Montserrat", body: "Roboto" },
    radius: "sm",
    spacing: "normal",
    shadow: "soft",
    style: "bold",
  },
  nav: {
    items: [
      { label: tx("Услуги", "Services", "Xizmatlar"), href: "#services" },
      { label: tx("Работы", "Projects", "Ishlar"), href: "#projects" },
      { label: tx("Отзывы", "Reviews", "Fikrlar"), href: "#reviews" },
      { label: tx("Контакты", "Contact", "Aloqa"), href: "#contact" },
    ],
  },
  pages: [
    {
      id: "page_home",
      slug: "home",
      title: tx("Главная", "Home", "Bosh sahifa"),
      sections: [
        {
          id: "hero",
          type: "hero",
          variant: "image-bg",
          props: {
            title: tx(
              "Ремонт квартир под ключ — в срок и по смете",
              "Turnkey renovation — on time and on budget",
              "Kvartirani kalitli taʼmirlash — oʻz vaqtida va smeta boʻyicha",
            ),
            subtitle: tx(
              "Фиксируем цену и сроки в договоре. Бесплатный замер и расчёт за 1 день.",
              "Price and deadlines fixed in the contract. Free measurement and estimate within a day.",
              "Narx va muddatlar shartnomada qayd etiladi. Bepul oʻlchov va hisob-kitob 1 kunda.",
            ),
            primaryCta: cta(
              "Рассчитать стоимость",
              "Get an estimate",
              "Narxni hisoblash",
              "#contact",
            ),
            image: pic(
              "photo-1618221195710-dd6b41faaea6",
              "Светлая гостиная после ремонта",
              "Bright living room after renovation",
              "Taʼmirdan keyingi yorugʻ mehmonxona",
              1800,
            ),
          },
        },
        {
          id: "features",
          type: "features",
          variant: "list",
          props: {
            title: tx("Почему выбирают нас", "Why choose us", "Nega bizni tanlashadi"),
            items: [
              {
                icon: "clock",
                title: tx("Сроки в договоре", "Deadlines in the contract", "Muddatlar shartnomada"),
                text: tx(
                  "За срыв срока выплачиваем неустойку.",
                  "We pay a penalty for missed deadlines.",
                  "Muddat buzilsa, jarima toʻlaymiz.",
                ),
              },
              {
                icon: "shield-check",
                title: tx("Гарантия 3 года", "3-year warranty", "3 yil kafolat"),
                text: tx(
                  "Устраняем недочёты бесплатно.",
                  "Defects fixed free of charge.",
                  "Kamchiliklarni bepul bartaraf etamiz.",
                ),
              },
              {
                icon: "award",
                title: tx("Свои бригады", "In-house crews", "Oʻz brigadalarimiz"),
                text: tx(
                  "Никаких подрядчиков «с улицы».",
                  "No random subcontractors.",
                  "Tasodifiy pudratchilarsiz.",
                ),
              },
              {
                icon: "wrench",
                title: tx(
                  "Материалы по оптовой цене",
                  "Wholesale materials",
                  "Materiallar ulgurji narxda",
                ),
                text: tx(
                  "Экономия до 15% на материалах.",
                  "Save up to 15% on materials.",
                  "Materiallarda 15% gacha tejash.",
                ),
              },
            ],
          },
        },
        {
          id: "services",
          type: "services",
          variant: "list",
          props: {
            title: tx("Услуги и цены", "Services and prices", "Xizmatlar va narxlar"),
            items: [
              {
                icon: "house",
                title: tx("Косметический ремонт", "Cosmetic renovation", "Kosmetik taʼmir"),
                text: tx(
                  "Покраска, обои, полы.",
                  "Painting, wallpaper, floors.",
                  "Boʻyash, oboy, pollar.",
                ),
                price: tx("от 250 000 сум/м²", "from $20/m²", "250 000 soʻm/m² dan"),
              },
              {
                icon: "wrench",
                title: tx("Капитальный ремонт", "Major renovation", "Kapital taʼmir"),
                text: tx(
                  "Электрика, сантехника, перепланировка.",
                  "Electrics, plumbing, re-planning.",
                  "Elektr, santexnika, qayta rejalashtirish.",
                ),
                price: tx("от 600 000 сум/м²", "from $50/m²", "600 000 soʻm/m² dan"),
              },
              {
                icon: "building",
                title: tx("Ремонт офисов", "Office renovation", "Ofis taʼmiri"),
                text: tx(
                  "Без остановки работы компании.",
                  "Without stopping your business.",
                  "Kompaniya ishini toʻxtatmasdan.",
                ),
              },
            ],
          },
        },
        {
          id: "projects",
          type: "projects",
          variant: "grid",
          props: {
            title: tx("Наши работы", "Our projects", "Bizning ishlar"),
            items: [
              {
                title: tx(
                  "Двухкомнатная квартира, 64 м²",
                  "Two-room flat, 64 m²",
                  "Ikki xonali kvartira, 64 m²",
                ),
                description: tx(
                  "Скандинавский стиль, срок — 58 дней.",
                  "Scandinavian style, 58 days.",
                  "Skandinav uslubi, muddati — 58 kun.",
                ),
                image: pic(
                  "photo-1600210492486-724fe5c67fb0",
                  "Светлая гостиная",
                  "Bright living room",
                  "Yorugʻ mehmonxona",
                  900,
                ),
                tags: [tx("квартира", "flat", "kvartira")],
              },
              {
                title: tx(
                  "Офис IT-компании, 120 м²",
                  "IT company office, 120 m²",
                  "IT-kompaniya ofisi, 120 m²",
                ),
                description: tx(
                  "Open space и две переговорные.",
                  "Open space and two meeting rooms.",
                  "Ochiq makon va ikkita muzokaralar xonasi.",
                ),
                image: pic(
                  "photo-1600880292203-757bb62b4baf",
                  "Команда в офисе",
                  "Team in the office",
                  "Ofisdagi jamoa",
                  900,
                ),
                tags: [tx("офис", "office", "ofis")],
              },
            ],
          },
        },
        {
          id: "reviews",
          type: "testimonials",
          variant: "single",
          props: {
            title: tx("Отзывы клиентов", "Client reviews", "Mijozlar fikrlari"),
            items: [
              {
                quote: tx(
                  "Уложились в срок и в бюджет, а уборку после себя сделали идеально.",
                  "They met the deadline and the budget, and cleaned up perfectly.",
                  "Muddat va byudjetga sigʻdilar, tozalashni ham aʼlo qilishdi.",
                ),
                author: tx("Бекзод Тошматов", "Bekzod Toshmatov", "Bekzod Toshmatov"),
                role: tx("владелец квартиры", "flat owner", "kvartira egasi"),
              },
            ],
          },
        },
        {
          id: "cta",
          type: "cta",
          variant: "banner",
          props: {
            title: tx(
              "Узнайте стоимость ремонта сегодня",
              "Find out the cost of your renovation today",
              "Taʼmir narxini bugunoq biling",
            ),
            text: tx(
              "Замер и смета — бесплатно.",
              "Measurement and estimate are free.",
              "Oʻlchov va smeta — bepul.",
            ),
            cta: cta("Позвонить", "Call us", "Qoʻngʻiroq qilish", "tel:+998901112233"),
          },
        },
        {
          id: "contact",
          type: "contact",
          variant: "simple",
          props: {
            title: tx("Контакты", "Contact", "Aloqa"),
            email: "info@masterhome.example",
            phone: "+998 90 111 22 33",
            address: tx(
              "Ташкент, ул. Навои, 8",
              "8 Navoi St, Tashkent",
              "Toshkent, Navoiy koʻchasi, 8",
            ),
            hours: tx("Пн–Сб 9:00–19:00", "Mon–Sat 9:00–19:00", "Du–Sha 9:00–19:00"),
            socials: [{ network: "telegram", href: "https://t.me/masterhome" }],
          },
        },
        {
          id: "footer",
          type: "footer",
          variant: "simple",
          props: {
            tagline: tx(
              "Ремонт, которым гордятся.",
              "Renovation you can be proud of.",
              "Faxrlansa arziydigan taʼmir.",
            ),
            copyright: tx("© 2026 Мастер Дом", "© 2026 Master Home", "© 2026 Usta Uy"),
          },
        },
      ],
    },
  ],
} satisfies SiteInput;
