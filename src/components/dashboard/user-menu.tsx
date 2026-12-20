"use client";

import { ChevronsUpDown, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";

/** Кнопка с именем пользователя внизу сайдбара: меню с выходом (и админкой — для администратора). */
export function UserMenu({
  name,
  email,
  isAdmin = false,
}: {
  name: string;
  email: string;
  isAdmin?: boolean;
}) {
  const t = useTranslations("Dashboard");
  const tAdmin = useTranslations("Admin");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const initials = (name || email).slice(0, 1).toUpperCase();

  async function signOut() {
    setPending(true);
    try {
      await authClient.signOut();
    } catch {
      // Сессия уже недействительна — всё равно уходим на главную.
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hover:bg-accent focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none focus-visible:ring-3">
        <Avatar>
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{name || email}</span>
          {name && <span className="text-muted-foreground block truncate text-xs">{email}</span>}
        </span>
        <ChevronsUpDown className="text-muted-foreground size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="w-(--radix-dropdown-menu-trigger-width)"
      >
        <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/dashboard/admin">
              <ShieldCheck />
              {tAdmin("link")}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={signOut} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <LogOut />}
          {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
