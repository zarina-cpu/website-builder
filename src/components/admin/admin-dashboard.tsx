import { CreditCard, ExternalLink, Sparkles, Users, Wand2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAdminSummary,
  listRecentGenerations,
  listRecentPayments,
  listUsers,
} from "@/lib/db/queries/admin";

type Formatter = Awaited<ReturnType<typeof getFormatter>>;

function money(format: Formatter, cents: number, currency: string) {
  return format.number(cents / 100, { style: "currency", currency: currency.toUpperCase() });
}

function sumRequests(requests: Partial<Record<string, number>>) {
  return Object.values(requests).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}

/**
 * Содержимое админки. Доступ проверяет страница (isAdmin) ДО рендера этого компонента:
 * здесь данные всех пользователей.
 */
export async function AdminDashboard({ stripeTestMode }: { stripeTestMode: boolean }) {
  const [summary, payments, users, generations, t, format] = await Promise.all([
    getAdminSummary(),
    listRecentPayments(),
    listUsers(),
    listRecentGenerations(),
    getTranslations("Admin"),
    getFormatter(),
  ]);
  const tKinds = await getTranslations("Billing.payments.kinds");
  const date = (d: Date) => format.dateTime(d, { dateStyle: "medium", timeStyle: "short" });
  const stripeUrl = `https://dashboard.stripe.com/${stripeTestMode ? "test/" : ""}payments`;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label={t("summary.users")}
          value={format.number(summary.users.total)}
          hint={t("summary.newThisWeek", { count: summary.users.newThisWeek })}
        />
        <StatCard
          icon={Sparkles}
          label={t("summary.pro")}
          value={format.number(summary.users.pro)}
          hint={t("summary.proHint")}
        />
        <StatCard
          icon={CreditCard}
          label={t("summary.revenue")}
          value={
            summary.revenue.length === 0
              ? "—"
              : summary.revenue.map((r) => money(format, r.total, r.currency)).join(" + ")
          }
          hint={
            summary.revenue.length === 0
              ? t("summary.noRevenue")
              : t("summary.revenueMonth", {
                  amount: summary.revenue
                    .map((r) => money(format, r.month, r.currency))
                    .join(" + "),
                })
          }
        />
        <StatCard
          icon={Wand2}
          label={t("summary.generations")}
          value={format.number(summary.generationsWeek.succeeded + summary.generationsWeek.failed)}
          hint={t("summary.generationsDetail", {
            ok: summary.generationsWeek.succeeded,
            failed: summary.generationsWeek.failed,
          })}
        />
      </div>

      <Section
        title={t("payments.title")}
        action={
          <Button asChild variant="outline" size="sm">
            <a href={stripeUrl} target="_blank" rel="noopener noreferrer">
              {t("openStripe")}
              <ExternalLink />
            </a>
          </Button>
        }
      >
        {payments.length === 0 ? (
          <Empty>{t("payments.empty")}</Empty>
        ) : (
          <Table
            head={[
              t("payments.date"),
              t("payments.user"),
              t("payments.kind"),
              t("payments.amount"),
              t("payments.status"),
            ]}
            rows={payments.map((p) => [
              date(p.createdAt),
              p.email,
              tKinds(p.kind),
              <span key="a" className="font-semibold tabular-nums">
                {money(format, p.amount, p.currency)}
              </span>,
              <Badge key="s" variant={p.status === "paid" ? "default" : "secondary"}>
                {p.status}
              </Badge>,
            ])}
            keys={payments.map((p) => p.id)}
          />
        )}
      </Section>

      <Section title={t("generations.title")}>
        {generations.length === 0 ? (
          <Empty>{t("generations.empty")}</Empty>
        ) : (
          <Table
            head={[
              t("generations.date"),
              t("generations.user"),
              t("generations.project"),
              t("generations.status"),
              t("generations.requests"),
              t("generations.duration"),
            ]}
            rows={generations.map((g) => [
              date(g.startedAt),
              g.email,
              g.projectName,
              <span key="s" title={g.error ?? undefined}>
                <Badge
                  variant={
                    g.status === "failed"
                      ? "destructive"
                      : g.status === "succeeded"
                        ? "default"
                        : "secondary"
                  }
                >
                  {t(`generations.statuses.${g.status}`)}
                </Badge>
              </span>,
              <span key="r" className="tabular-nums">
                {sumRequests(g.aiRequests)}
              </span>,
              g.finishedAt
                ? t("generations.seconds", {
                    count: Math.round((g.finishedAt.getTime() - g.startedAt.getTime()) / 1000),
                  })
                : "—",
            ])}
            keys={generations.map((g) => g.id)}
          />
        )}
      </Section>

      <Section title={t("users.title")}>
        <Table
          head={[
            t("users.joined"),
            t("users.user"),
            t("users.plan"),
            t("users.credits"),
            t("users.projects"),
          ]}
          rows={users.map((u) => [
            date(u.createdAt),
            u.email,
            <Badge key="p" variant={u.plan === "pro" ? "default" : "secondary"}>
              {u.plan === "pro" ? "Pro" : "Free"}
            </Badge>,
            <span key="c" className="tabular-nums">
              {u.planCredits + u.bonusCredits}
            </span>,
            <span key="n" className="tabular-nums">
              {u.projects}
            </span>,
          ])}
          keys={users.map((u) => u.id)}
        />
      </Section>
    </>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border p-4">
      <span className="text-muted-foreground flex items-center gap-2 text-sm">
        <Icon className="size-4" />
        {label}
      </span>
      <span className="font-heading text-2xl font-semibold tabular-nums">{value}</span>
      <span className="text-muted-foreground text-xs">{hint}</span>
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-8 text-center text-sm">
      {children}
    </p>
  );
}

function Table({ head, rows, keys }: { head: string[]; rows: ReactNode[][]; keys: string[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-left">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((cells, i) => (
            <tr key={keys[i]}>
              {cells.map((cell, j) => (
                <td key={j} className="px-4 py-2 whitespace-nowrap">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </>
  );
}
