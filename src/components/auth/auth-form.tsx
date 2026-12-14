"use client";

import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import { authErrorKey, type AuthErrorKey } from "@/lib/auth/errors";

type Mode = "sign-in" | "sign-up";
type ErrorKey = AuthErrorKey | "nameRequired";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

/** Куда вести после входа: пока это кабинет. */
const AFTER_AUTH_PATH = "/dashboard/projects";

export function AuthForm({ mode }: { mode: Mode }) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);

  const isSignUp = mode === "sign-up";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const parsed = credentialsSchema.safeParse({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    });

    if (isSignUp && !name) return setError("nameRequired");
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      return setError(field === "email" ? "invalidEmail" : "passwordTooShort");
    }

    setPending("email");
    const { email, password } = parsed.data;
    try {
      // Клиент Neon Auth бросает исключение при ошибке; { error } проверяем на всякий случай.
      const { error: authError } = isSignUp
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password });
      if (authError) throw authError;
    } catch (caught) {
      setPending(null);
      return setError(authErrorKey(caught));
    }
    router.replace(AFTER_AUTH_PATH);
    router.refresh();
  }

  async function onGoogle() {
    setError(null);
    setPending("google");
    try {
      const { error: authError } = await authClient.signIn.social({
        provider: "google",
        // Возврат на защищённую страницу: proxy.ts завершит вход (обмен кода на сессию).
        callbackURL: `${window.location.origin}/${locale}${AFTER_AUTH_PATH}`,
      });
      if (authError) throw authError;
    } catch (caught) {
      setPending(null);
      setError(authErrorKey(caught));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={onGoogle}
        disabled={pending !== null}
      >
        {pending === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
        {t("google")}
      </Button>

      <div className="text-muted-foreground flex items-center gap-3 text-xs uppercase">
        <span className="bg-border h-px flex-1" />
        {t("or")}
        <span className="bg-border h-px flex-1" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {isSignUp && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">{t("fields.name")}</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              placeholder={t("fields.namePlaceholder")}
              required
            />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t("fields.email")}</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t("fields.password")}</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={8}
            required
            aria-describedby="password-hint"
          />
          {isSignUp && (
            <p id="password-hint" className="text-muted-foreground text-xs">
              {t("fields.passwordHint")}
            </p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm"
          >
            {t(`errors.${error}`)}
          </p>
        )}

        <Button type="submit" size="lg" disabled={pending !== null}>
          {pending === "email" && <Loader2 className="animate-spin" />}
          {t(isSignUp ? "signUp.submit" : "signIn.submit")}
        </Button>
      </form>

      <p className="text-muted-foreground text-center text-sm">
        {t(isSignUp ? "signUp.haveAccount" : "signIn.noAccount")}{" "}
        <Link
          href={isSignUp ? "/sign-in" : "/sign-up"}
          className="text-primary font-medium underline-offset-4 hover:underline"
        >
          {t(isSignUp ? "signUp.signInLink" : "signIn.signUpLink")}
        </Link>
      </p>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.44.35-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.97 10.97 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}
