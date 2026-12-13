import { notFound } from "next/navigation";

// Любой неизвестный путь внутри /[locale]/... → локализованная страница 404.
export default function CatchAllPage() {
  notFound();
}
