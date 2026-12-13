import { ThemeToggle } from "@/components/common/theme-toggle";
import { DesignShowcase } from "@/components/showcase/design-showcase";

// Временная стартовая страница: витрина дизайн-системы (шаг 0.3).
// Будет заменена лендингом сервиса и маршрутами [locale].
export default function Home() {
  return (
    <>
      <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6">
          <span className="font-heading font-semibold">AI Website Builder</span>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex-1">
        <DesignShowcase />
      </main>
    </>
  );
}
