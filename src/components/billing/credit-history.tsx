import { History } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/dashboard/coming-soon";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listCreditTransactions } from "@/lib/db/queries/credits";
import { cn } from "@/lib/utils";

/** Журнал начислений и списаний генераций. Читает сессию — только внутри Suspense. */
export async function CreditHistory() {
  const current = await getCurrentUser();
  if (!current) return null; // редирект делает CurrentPlan на этой же странице

  const [rows, t, format] = await Promise.all([
    listCreditTransactions(current.user.id),
    getTranslations("Billing.history"),
    getFormatter(),
  ]);

  return (
    <section className="space-y-4">
      <h2 className="font-heading text-xl font-semibold">{t("title")}</h2>
      {rows.length === 0 ? (
        <ComingSoon icon={History} title={t("emptyTitle")} text={t("emptyText")} />
      ) : (
        <ul className="divide-y rounded-xl border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{t(`reasons.${row.reason}`)}</p>
                <p className="text-muted-foreground text-xs">
                  {format.dateTime(row.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <span
                className={cn(
                  "font-heading font-semibold tabular-nums",
                  row.delta > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground",
                )}
              >
                {format.number(row.delta, { signDisplay: "always" })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-foreground text-xs">{t("paymentsSoon")}</p>
    </section>
  );
}

export function CreditHistorySkeleton() {
  return <Skeleton className="h-32 w-full rounded-xl" />;
}
