// Временная стартовая страница (шаг 0.2). Будет заменена лендингом сервиса и маршрутами [locale].
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center font-sans">
      <span className="border-foreground/15 text-foreground/60 rounded-full border px-3 py-1 text-xs">
        Шаг 0.2 · каркас проекта
      </span>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">AI Website Builder</h1>
      <p className="text-foreground/70 max-w-md">
        Каркас готов: Next.js, TypeScript, Tailwind CSS. Дальше — дизайн-система, языки, вход и
        AI-агенты.
      </p>
    </main>
  );
}
