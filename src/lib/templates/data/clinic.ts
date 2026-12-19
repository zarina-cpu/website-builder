import type { SiteInput } from "@/lib/site-schema";

import { cta, pic, tx } from "../helpers";

/** Сайт клиники / медицинского центра (стоматология). */
export const clinicTemplate = {
  schemaVersion: 1,
  type: "business",
  locales: ["ru", "en", "uz", "uz-Cyrl"],
  defaultLocale: "ru",
  brand: { name: tx("Дент Плюс", "Dent Plus", "Dent Plyus") },
  meta: {
    title: tx(
      "Дент Плюс — стоматология в Ташкенте",
      "Dent Plus — dental clinic in Tashkent",
      "Dent Plyus — Toshkentdagi stomatologiya",
    ),
    description: tx(
      "Лечение, чистка и протезирование зубов без боли. Запись онлайн.",
      "Treatment, cleaning and prosthetics without pain. Book online.",
      "Davolash, tozalash va protezlash ogʻriqsiz. Onlayn yoziling.",
    ),
  },
  theme: {
    colors: {
      primary: "#0f766e",
      primaryForeground: "#ffffff",
      secondary: "#e6f4f1",
      accent: "#0ea5e9",
      background: "#ffffff",
      foreground: "#10312e",
      muted: "#f2f8f7",
      mutedForeground: "#4b6764",
      border: "#d5e6e3",
    },
    fonts: { heading: "Nunito", body: "Open Sans" },
    radius: "lg",
    spacing: "normal",
    shadow: "soft",
    style: "corporate",
  },
  nav: {
    items: [
      { label: tx("Услуги", "Services", "Xizmatlar"), href: "#services" },
      { label: tx("О клинике", "About", "Klinika haqida"), href: "#about" },
      { label: tx("Врачи", "Doctors", "Shifokorlar"), href: "#team" },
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
          variant: "split",
          props: {
            eyebrow: tx(
              "Стоматология для всей семьи",
              "Dentistry for the whole family",
              "Butun oila uchun stomatologiya",
            ),
            title: tx(
              "Здоровая улыбка без страха и боли",
              "A healthy smile without fear or pain",
              "Qoʻrquv va ogʻriqsiz sogʻlom tabassum",
            ),
            subtitle: tx(
              "Современное оборудование, опытные врачи и честные цены. Первая консультация — бесплатно.",
              "Modern equipment, experienced doctors and fair prices. The first consultation is free.",
              "Zamonaviy uskunalar, tajribali shifokorlar va halol narxlar. Birinchi maslahat — bepul.",
            ),
            primaryCta: cta("Записаться", "Book a visit", "Yozilish", "#contact"),
            secondaryCta: cta(
              "Услуги и цены",
              "Services and prices",
              "Xizmatlar va narxlar",
              "#services",
            ),
            image: pic(
              "photo-1629909613654-28e377c37b09",
              "Стоматологический кабинет",
              "Dental treatment room",
              "Stomatologiya xonasi",
            ),
          },
        },
        {
          id: "services",
          type: "services",
          variant: "cards",
          props: {
            title: tx("Услуги", "Services", "Xizmatlar"),
            subtitle: tx(
              "Прозрачные цены без скрытых платежей",
              "Clear prices, no hidden fees",
              "Yashirin toʻlovlarsiz shaffof narxlar",
            ),
            items: [
              {
                icon: "stethoscope",
                title: tx("Лечение кариеса", "Cavity treatment", "Kariesni davolash"),
                text: tx(
                  "Бережное лечение с современной анестезией.",
                  "Gentle treatment with modern anaesthesia.",
                  "Zamonaviy anesteziya bilan ehtiyotkor davolash.",
                ),
                price: tx("от 250 000 сум", "from $20", "250 000 soʻmdan"),
              },
              {
                icon: "sparkles",
                title: tx(
                  "Профессиональная чистка",
                  "Professional cleaning",
                  "Professional tozalash",
                ),
                text: tx(
                  "Удаление налёта и камня, полировка.",
                  "Plaque and tartar removal, polishing.",
                  "Karash va toshlarni olib tashlash, jilolash.",
                ),
                price: tx("от 300 000 сум", "from $25", "300 000 soʻmdan"),
              },
              {
                icon: "smile",
                title: tx("Отбеливание", "Whitening", "Oqartirish"),
                text: tx(
                  "Светлее на 5–8 тонов за один визит.",
                  "5–8 shades lighter in one visit.",
                  "Bir tashrifda 5–8 ton oqroq.",
                ),
                price: tx("от 1 200 000 сум", "from $100", "1 200 000 soʻmdan"),
              },
              {
                icon: "gem",
                title: tx("Протезирование", "Prosthetics", "Protezlash"),
                text: tx(
                  "Коронки и виниры, которые выглядят естественно.",
                  "Crowns and veneers that look natural.",
                  "Tabiiy koʻrinadigan koronka va vinirlar.",
                ),
                price: tx("от 2 500 000 сум", "from $200", "2 500 000 soʻmdan"),
              },
            ],
          },
        },
        {
          id: "about",
          type: "about",
          variant: "text-image",
          props: {
            title: tx("О клинике", "About the clinic", "Klinika haqida"),
            text: tx(
              "Мы работаем с 2012 года и помогли более 20 000 пациентов. Стерилизуем инструменты по международным стандартам, а каждому пациенту составляем понятный план лечения.",
              "We have worked since 2012 and helped more than 20,000 patients. Instruments are sterilised to international standards, and every patient gets a clear treatment plan.",
              "Biz 2012-yildan beri ishlaymiz va 20 000 dan ortiq bemorga yordam berdik. Asboblar xalqaro standartlar boʻyicha sterillanadi, har bir bemorga esa tushunarli davolash rejasi tuziladi.",
            ),
            image: pic(
              "photo-1576091160399-112ba8d25d1d",
              "Врач за работой",
              "A doctor at work",
              "Ish ustidagi shifokor",
            ),
            stats: [
              { value: "2012", label: tx("год основания", "founded", "tashkil etilgan yil") },
              { value: "20 000+", label: tx("пациентов", "patients", "bemor") },
              { value: "12", label: tx("врачей", "doctors", "shifokor") },
            ],
          },
        },
        {
          id: "team",
          type: "team",
          variant: "grid",
          props: {
            title: tx("Наши врачи", "Our doctors", "Bizning shifokorlar"),
            members: [
              {
                name: tx("Нигора Абдуллаева", "Nigora Abdullaeva", "Nigora Abdullayeva"),
                role: tx(
                  "терапевт, главный врач",
                  "therapist, chief doctor",
                  "terapevt, bosh shifokor",
                ),
              },
              {
                name: tx("Рустам Юсупов", "Rustam Yusupov", "Rustam Yusupov"),
                role: tx("хирург-имплантолог", "implant surgeon", "implantolog-jarroh"),
              },
              {
                name: tx("Севара Хасанова", "Sevara Khasanova", "Sevara Hasanova"),
                role: tx("ортодонт", "orthodontist", "ortodont"),
              },
            ],
          },
        },
        {
          id: "reviews",
          type: "testimonials",
          variant: "grid",
          props: {
            title: tx("Отзывы пациентов", "Patient reviews", "Bemorlar fikrlari"),
            items: [
              {
                quote: tx(
                  "Впервые лечила зуб без страха. Всё объяснили и ничего не навязывали.",
                  "First time I treated a tooth without fear. Everything was explained, nothing pushed.",
                  "Birinchi marta tishni qoʻrqmasdan davoladim. Hammasini tushuntirishdi, hech narsani majburlashmadi.",
                ),
                author: tx("Гулнора", "Gulnora", "Gulnora"),
              },
              {
                quote: tx(
                  "Сделали отбеливание и чистку за один визит. Результат отличный.",
                  "Whitening and cleaning in a single visit. Excellent result.",
                  "Oqartirish va tozalashni bir tashrifda qilishdi. Natija ajoyib.",
                ),
                author: tx("Анвар", "Anvar", "Anvar"),
              },
            ],
          },
        },
        {
          id: "faq",
          type: "faq",
          variant: "accordion",
          props: {
            title: tx("Частые вопросы", "FAQ", "Koʻp soʻraladigan savollar"),
            items: [
              {
                question: tx("Это больно?", "Does it hurt?", "Ogʻriydimi?"),
                answer: tx(
                  "Мы используем современную анестезию — вы почувствуете только давление.",
                  "We use modern anaesthesia — you will only feel pressure.",
                  "Zamonaviy anesteziyadan foydalanamiz — faqat bosim sezasiz.",
                ),
              },
              {
                question: tx("Есть ли гарантия?", "Is there a warranty?", "Kafolat bormi?"),
                answer: tx(
                  "На лечение и протезы — от 1 года до 5 лет.",
                  "From 1 to 5 years on treatment and prosthetics.",
                  "Davolash va protezlarga — 1 yildan 5 yilgacha.",
                ),
              },
            ],
          },
        },
        {
          id: "contact",
          type: "contact",
          variant: "split",
          props: {
            title: tx("Запись на приём", "Book an appointment", "Qabulga yozilish"),
            email: "hello@dentplus.example",
            phone: "+998 71 123 45 67",
            address: tx(
              "Ташкент, ул. Шота Руставели, 22",
              "22 Shota Rustaveli St, Tashkent",
              "Toshkent, Shota Rustaveli koʻchasi, 22",
            ),
            hours: tx("Пн–Сб 9:00–20:00", "Mon–Sat 9:00–20:00", "Du–Sha 9:00–20:00"),
            socials: [{ network: "instagram", href: "https://instagram.com/dentplus" }],
          },
        },
        {
          id: "footer",
          type: "footer",
          variant: "simple",
          props: {
            tagline: tx(
              "Здоровая улыбка — наша работа.",
              "A healthy smile is our job.",
              "Sogʻlom tabassum — bizning ishimiz.",
            ),
            copyright: tx("© 2026 Дент Плюс", "© 2026 Dent Plus", "© 2026 Dent Plyus"),
          },
        },
      ],
    },
  ],
} satisfies SiteInput;
