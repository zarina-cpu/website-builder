import type { SiteInput } from "@/lib/site-schema";

import { cta, pic, tx } from "../helpers";

/** Портфолио фотографа (тёмная тема). */
export const photographerTemplate = {
  schemaVersion: 1,
  type: "portfolio",
  locales: ["ru", "en", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
  brand: { name: tx("Лола Каримова", "Lola Karimova", "Lola Karimova") },
  meta: {
    title: tx(
      "Лола Каримова — фотограф",
      "Lola Karimova — photographer",
      "Lola Karimova — fotograf",
    ),
    description: tx(
      "Свадебная, семейная и портретная съёмка в Самарканде и по Узбекистану.",
      "Wedding, family and portrait photography in Samarkand and across Uzbekistan.",
      "Samarqand va Oʻzbekiston boʻylab nikoh, oilaviy va portret suratlari.",
    ),
  },
  theme: {
    colors: {
      primary: "#e8c27a",
      primaryForeground: "#14120f",
      secondary: "#1c1a16",
      accent: "#e8c27a",
      background: "#12100d",
      foreground: "#f4efe7",
      muted: "#1a1814",
      mutedForeground: "#b8b0a2",
      border: "#2e2a23",
    },
    fonts: { heading: "Lora", body: "Inter" },
    radius: "none",
    spacing: "airy",
    shadow: "none",
    style: "elegant",
  },
  nav: {
    items: [
      { label: tx("Галерея", "Gallery", "Galereya"), href: "#gallery" },
      { label: tx("Обо мне", "About", "Men haqimda"), href: "#about" },
      { label: tx("Пакеты", "Packages", "Paketlar"), href: "#services" },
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
            eyebrow: tx(
              "Фотограф в Самарканде",
              "Photographer in Samarkand",
              "Samarqanddagi fotograf",
            ),
            title: tx(
              "Моменты, к которым хочется возвращаться",
              "Moments worth coming back to",
              "Qaytgingiz keladigan lahzalar",
            ),
            primaryCta: cta(
              "Смотреть галерею",
              "See the gallery",
              "Galereyani koʻrish",
              "#gallery",
            ),
            secondaryCta: cta(
              "Забронировать дату",
              "Book a date",
              "Sanani band qilish",
              "#contact",
            ),
            image: pic(
              "photo-1519741497674-611481863552",
              "Свадебная пара",
              "A wedding couple",
              "Nikoh juftligi",
              1800,
            ),
          },
        },
        {
          id: "gallery",
          type: "gallery",
          variant: "masonry",
          props: {
            title: tx("Галерея", "Gallery", "Galereya"),
            images: [
              pic(
                "photo-1511285560929-80b456fea0bc",
                "Свадебный букет",
                "Wedding bouquet",
                "Nikoh guldastasi",
                900,
              ),
              pic(
                "photo-1522673607200-164d1b6ce486",
                "Молодожёны",
                "Newlyweds",
                "Yangi turmush qurganlar",
                900,
              ),
              pic(
                "photo-1529636798458-92182e662485",
                "Тёплый свет на закате",
                "Warm sunset light",
                "Quyosh botishidagi iliq yorugʻlik",
                900,
              ),
              pic(
                "photo-1494790108377-be9c29b29330",
                "Портрет девушки",
                "Portrait of a woman",
                "Qiz portreti",
                900,
              ),
              pic(
                "photo-1500648767791-00dcc994a43e",
                "Портрет мужчины",
                "Portrait of a man",
                "Erkak portreti",
                900,
              ),
              pic(
                "photo-1532712938310-34cb3982ef74",
                "Семейная прогулка",
                "Family walk",
                "Oilaviy sayr",
                900,
              ),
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
              "Снимаю живо и без постановок: слежу за светом, эмоциями и деталями. Готовые кадры — через 14 дней, с мягкой цветокоррекцией.",
              "I shoot naturally, without staged poses: light, emotion and detail. Finished photos in 14 days with gentle colour grading.",
              "Sunʼiy pozalarsiz, jonli suratga olaman: yorugʻlik, his-tuygʻu va tafsilotlarga eʼtibor beraman. Tayyor suratlar — 14 kunda, yumshoq rang korreksiyasi bilan.",
            ),
            stats: [
              { value: "9", label: tx("лет съёмки", "years shooting", "yillik tajriba") },
              {
                value: "300+",
                label: tx("свадеб и съёмок", "weddings and shoots", "nikoh va suratga olish"),
              },
            ],
          },
        },
        {
          id: "services",
          type: "pricing",
          variant: "cards",
          props: {
            title: tx("Пакеты съёмки", "Shooting packages", "Suratga olish paketlari"),
            plans: [
              {
                name: tx("Портрет", "Portrait", "Portret"),
                price: tx("900 000 сум", "$70", "900 000 soʻm"),
                period: tx("1 час", "1 hour", "1 soat"),
                features: [
                  tx("30 обработанных фото", "30 edited photos", "30 ta ishlov berilgan surat"),
                  tx("Подбор локации", "Location scouting", "Joy tanlash"),
                ],
              },
              {
                name: tx("Свадьба", "Wedding", "Nikoh"),
                price: tx("4 500 000 сум", "$360", "4 500 000 soʻm"),
                period: tx("весь день", "full day", "butun kun"),
                features: [
                  tx(
                    "300+ обработанных фото",
                    "300+ edited photos",
                    "300+ ta ishlov berilgan surat",
                  ),
                  tx("Фотоальбом", "Photo album", "Foto albom"),
                  tx("Второй фотограф", "Second photographer", "Ikkinchi fotograf"),
                ],
                highlighted: true,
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
                  "Фото получились живыми, мы пересматриваем их до сих пор.",
                  "The photos came out alive — we still look through them.",
                  "Suratlar jonli chiqdi — hanuz qayta-qayta koʻramiz.",
                ),
                author: tx("Азиза и Тимур", "Aziza and Timur", "Aziza va Temur"),
                role: tx("молодожёны", "newlyweds", "yangi turmush qurganlar"),
              },
            ],
          },
        },
        {
          id: "contact",
          type: "contact",
          variant: "simple",
          props: {
            title: tx("Забронировать дату", "Book a date", "Sanani band qilish"),
            text: tx(
              "Напишите дату и тип съёмки — отвечу в течение дня.",
              "Send me the date and type of shoot — I reply within a day.",
              "Sana va suratga olish turini yozing — bir kun ichida javob beraman.",
            ),
            email: "lola@photo.example",
            phone: "+998 91 777 88 99",
            socials: [{ network: "instagram", href: "https://instagram.com/lola.photo" }],
          },
        },
        {
          id: "footer",
          type: "footer",
          variant: "simple",
          props: {
            copyright: tx("© 2026 Лола Каримова", "© 2026 Lola Karimova", "© 2026 Lola Karimova"),
          },
        },
      ],
    },
  ],
} satisfies SiteInput;
