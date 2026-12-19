import type { SiteInput } from "@/lib/site-schema";

import { cta, pic, tx } from "../helpers";

/** Портфолио дизайнера / фрилансера. */
export const designerTemplate = {
  schemaVersion: 1,
  type: "portfolio",
  locales: ["ru", "en", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
  brand: { name: tx("Дилшод Назаров", "Dilshod Nazarov", "Dilshod Nazarov") },
  meta: {
    title: tx(
      "Дилшод Назаров — графический дизайнер",
      "Dilshod Nazarov — graphic designer",
      "Dilshod Nazarov — grafik dizayner",
    ),
    description: tx(
      "Айдентика, упаковка и сайты для небольших брендов. Портфолио и контакты.",
      "Branding, packaging and websites for small brands. Portfolio and contacts.",
      "Kichik brendlar uchun identika, qadoq va saytlar. Portfolio va aloqa.",
    ),
  },
  theme: {
    colors: {
      primary: "#111827",
      primaryForeground: "#ffffff",
      secondary: "#f3f4f6",
      accent: "#db2777",
      background: "#ffffff",
      foreground: "#111827",
      muted: "#f9fafb",
      mutedForeground: "#4b5563",
      border: "#e5e7eb",
    },
    fonts: { heading: "Unbounded", body: "Inter" },
    radius: "sm",
    spacing: "airy",
    shadow: "none",
    style: "minimal",
  },
  nav: {
    items: [
      { label: tx("Работы", "Work", "Ishlar"), href: "#projects" },
      { label: tx("Обо мне", "About", "Men haqimda"), href: "#about" },
      { label: tx("Услуги", "Services", "Xizmatlar"), href: "#services" },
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
          variant: "centered",
          props: {
            eyebrow: tx("Графический дизайнер", "Graphic designer", "Grafik dizayner"),
            title: tx(
              "Дизайн, который запоминается",
              "Design people remember",
              "Esda qoladigan dizayn",
            ),
            subtitle: tx(
              "Помогаю небольшим брендам выглядеть уверенно: логотипы, упаковка, сайты.",
              "I help small brands look confident: logos, packaging, websites.",
              "Kichik brendlarga ishonchli koʻrinishga yordam beraman: logotip, qadoq, saytlar.",
            ),
            primaryCta: cta("Смотреть работы", "See my work", "Ishlarni koʻrish", "#projects"),
            secondaryCta: cta("Связаться", "Get in touch", "Bogʻlanish", "#contact"),
          },
        },
        {
          id: "projects",
          type: "projects",
          variant: "grid",
          props: {
            title: tx("Избранные работы", "Selected work", "Tanlangan ishlar"),
            items: [
              {
                title: tx("Айдентика кофейни", "Coffee shop identity", "Qahvaxona identikasi"),
                description: tx(
                  "Логотип, меню и упаковка для сети кофеен.",
                  "Logo, menu and packaging for a coffee chain.",
                  "Qahvaxonalar tarmogʻi uchun logotip, menyu va qadoq.",
                ),
                image: pic(
                  "photo-1509042239860-f550ce710b93",
                  "Стаканы с логотипом",
                  "Cups with a logo",
                  "Logotipli stakanlar",
                  900,
                ),
                tags: [tx("логотип", "logo", "logotip"), tx("упаковка", "packaging", "qadoq")],
              },
              {
                title: tx("Сайт студии йоги", "Yoga studio website", "Yoga studiyasi sayti"),
                description: tx(
                  "Дизайн и вёрстка сайта с расписанием.",
                  "Design and build of a website with a schedule.",
                  "Jadvalli saytning dizayni va ishlab chiqilishi.",
                ),
                image: pic(
                  "photo-1460925895917-afdab827c52f",
                  "Дизайн сайта на экране",
                  "Website design on screen",
                  "Ekrandagi sayt dizayni",
                  900,
                ),
                tags: [tx("сайт", "web", "sayt")],
              },
              {
                title: tx("Брендбук чайной марки", "Tea brand guidelines", "Choy brendi brendbuki"),
                description: tx(
                  "Палитра, шрифты и правила использования логотипа.",
                  "Palette, fonts and logo usage rules.",
                  "Palitra, shriftlar va logotipdan foydalanish qoidalari.",
                ),
                image: pic(
                  "photo-1561070791-2526d30994b5",
                  "Образцы цветов и палитры",
                  "Colour swatches and palettes",
                  "Ranglar namunalari va palitralar",
                  900,
                ),
                tags: [tx("брендбук", "brand book", "brendbuk")],
              },
            ],
          },
        },
        {
          id: "about",
          type: "about",
          variant: "centered",
          props: {
            title: tx("Обо мне", "About me", "Men haqimda"),
            text: tx(
              "Я дизайнер с опытом 7 лет. Работал в агентстве, а сейчас делаю проекты для малого бизнеса напрямую: без посредников, с понятными сроками и ценой.",
              "I am a designer with 7 years of experience. I worked at an agency and now take on small-business projects directly: no middlemen, clear deadlines and prices.",
              "Men 7 yillik tajribaga ega dizaynerman. Agentlikda ishlaganman, hozir esa kichik biznes loyihalarini bevosita qilaman: vositachilarsiz, aniq muddat va narx bilan.",
            ),
            stats: [
              { value: "7", label: tx("лет опыта", "years of experience", "yillik tajriba") },
              { value: "60+", label: tx("проектов", "projects", "loyiha") },
            ],
          },
        },
        {
          id: "services",
          type: "services",
          variant: "cards",
          props: {
            title: tx("Услуги", "Services", "Xizmatlar"),
            items: [
              {
                icon: "palette",
                title: tx("Логотип и айдентика", "Logo and identity", "Logotip va identika"),
                text: tx(
                  "Знак, цвета, шрифты, брендбук.",
                  "Mark, colours, fonts, brand book.",
                  "Belgi, ranglar, shriftlar, brendbuk.",
                ),
                price: tx("от 3 000 000 сум", "from $250", "3 000 000 soʻmdan"),
              },
              {
                icon: "layers",
                title: tx("Упаковка", "Packaging", "Qadoq"),
                text: tx(
                  "Дизайн коробок, этикеток и пакетов.",
                  "Design of boxes, labels and bags.",
                  "Quti, yorliq va paketlar dizayni.",
                ),
                price: tx("от 2 000 000 сум", "from $160", "2 000 000 soʻmdan"),
              },
              {
                icon: "monitor",
                title: tx("Сайт", "Website", "Sayt"),
                text: tx(
                  "Дизайн и запуск лендинга.",
                  "Landing page design and launch.",
                  "Lending dizayni va ishga tushirish.",
                ),
                price: tx("от 4 000 000 сум", "from $320", "4 000 000 soʻmdan"),
              },
            ],
          },
        },
        {
          id: "reviews",
          type: "testimonials",
          variant: "single",
          props: {
            title: tx("Отзывы", "Testimonials", "Fikrlar"),
            items: [
              {
                quote: tx(
                  "Дилшод быстро понял задачу и предложил решение лучше, чем мы ожидали.",
                  "Dilshod grasped the brief quickly and offered a better solution than we expected.",
                  "Dilshod topshiriqni tez tushundi va kutganimizdan yaxshiroq yechim taklif qildi.",
                ),
                author: tx("Камола Ахмедова", "Kamola Akhmedova", "Kamola Ahmedova"),
                role: tx("основатель чайного бренда", "tea brand founder", "choy brendi asoschisi"),
              },
            ],
          },
        },
        {
          id: "contact",
          type: "contact",
          variant: "simple",
          props: {
            title: tx("Давайте работать вместе", "Let's work together", "Birga ishlaymiz"),
            text: tx(
              "Расскажите о проекте — отвечу в течение дня.",
              "Tell me about your project — I reply within a day.",
              "Loyihangiz haqida yozing — bir kun ichida javob beraman.",
            ),
            email: "hello@dilshod.example",
            phone: "+998 93 555 66 77",
            socials: [
              { network: "instagram", href: "https://instagram.com/dilshod.design" },
              { network: "telegram", href: "https://t.me/dilshoddesign" },
            ],
          },
        },
        {
          id: "footer",
          type: "footer",
          variant: "simple",
          props: {
            copyright: tx(
              "© 2026 Дилшод Назаров",
              "© 2026 Dilshod Nazarov",
              "© 2026 Dilshod Nazarov",
            ),
          },
        },
      ],
    },
  ],
} satisfies SiteInput;
