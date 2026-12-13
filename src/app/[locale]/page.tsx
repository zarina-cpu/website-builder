import { SiteHeader } from "@/components/common/site-header";
import { DesignShowcase } from "@/components/showcase/design-showcase";

// Временная стартовая страница: витрина дизайн-системы.
// Будет заменена лендингом сервиса (шаг 8.1).
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <DesignShowcase />
      </main>
    </>
  );
}
