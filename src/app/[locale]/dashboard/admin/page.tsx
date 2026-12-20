import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AdminDashboard, AdminDashboardSkeleton } from "@/components/admin/admin-dashboard";
import { PageHeader } from "@/components/dashboard/page-header";
import { isAdmin } from "@/lib/admin/access";
import { getCurrentUser } from "@/lib/auth/current-user";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * Админка: оплаты, пользователи и генерации по всему сервису (только чтение).
 * Вход в кабинет проверяет proxy.ts; здесь — что это администратор (ADMIN_USER_IDS).
 * Остальным — 404, как будто страницы нет.
 */
export default function AdminPage() {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}

async function AdminContent() {
  const current = await getCurrentUser();
  if (!current || !isAdmin(current.user.id)) notFound();

  const t = await getTranslations("Admin");
  const stripeTestMode = !process.env.STRIPE_SECRET_KEY?.trim().startsWith("sk_live_");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <AdminDashboard stripeTestMode={stripeTestMode} />
    </>
  );
}
