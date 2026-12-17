import { Skeleton } from "@/components/ui/skeleton";

/** Пока раздел кабинета загружается: заголовок и карточки-заглушки. */
export default function DashboardLoading() {
  return (
    <div aria-busy className="flex flex-1 flex-col gap-8">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
