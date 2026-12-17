import {
  Briefcase,
  Download,
  FolderGit2,
  History,
  Languages,
  MessageSquareText,
  MonitorSmartphone,
  PenLine,
  Rocket,
  Sparkles,
  Store,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export function SectionShell({
  id,
  title,
  subtitle,
  children,
  muted,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  muted?: boolean;
}) {
  return (
    <section id={id} className={muted ? "bg-muted/40 scroll-mt-16 border-y" : "scroll-mt-16"}>
      <div className="mx-auto w-full max-w-6xl space-y-10 px-6 py-20">
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <h2 className="font-heading text-3xl font-semibold tracking-tight text-balance">
            {title}
          </h2>
          {subtitle && <p className="text-muted-foreground text-lg text-pretty">{subtitle}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

function IconBadge({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-lg">
      <Icon className="size-5" />
    </span>
  );
}

export async function HowItWorks() {
  const t = await getTranslations("Landing.how");
  const steps = [
    { key: "s1", icon: PenLine },
    { key: "s2", icon: Wand2 },
    { key: "s3", icon: Rocket },
  ] as const;
  return (
    <SectionShell id="how-it-works" title={t("title")} subtitle={t("subtitle")} muted>
      <ol className="grid gap-6 md:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.key} className="bg-card relative space-y-4 rounded-xl border p-6">
            <div className="flex items-center justify-between">
              <IconBadge icon={step.icon} />
              <span className="font-heading text-muted-foreground/40 text-4xl font-semibold">
                {i + 1}
              </span>
            </div>
            <h3 className="font-heading text-lg font-semibold">{t(`${step.key}.title`)}</h3>
            <p className="text-muted-foreground">{t(`${step.key}.text`)}</p>
          </li>
        ))}
      </ol>
    </SectionShell>
  );
}

export async function Features() {
  const t = await getTranslations("Landing.features");
  const items = [
    { key: "languages", icon: Languages },
    { key: "chat", icon: MessageSquareText },
    { key: "preview", icon: MonitorSmartphone },
    { key: "versions", icon: History },
    { key: "github", icon: FolderGit2 },
    { key: "zip", icon: Download },
  ] as const;
  return (
    <SectionShell id="platform-features" title={t("title")} subtitle={t("subtitle")}>
      <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.key} className="space-y-3">
            <IconBadge icon={item.icon} />
            <h3 className="font-heading text-lg font-semibold">{t(`${item.key}.title`)}</h3>
            <p className="text-muted-foreground">{t(`${item.key}.text`)}</p>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

export async function Audience() {
  const t = await getTranslations("Landing.audience");
  const items = [
    { key: "business", icon: Store },
    { key: "freelancers", icon: Briefcase },
    { key: "startups", icon: Rocket },
  ] as const;
  return (
    <SectionShell title={t("title")} muted>
      <ul className="grid gap-6 md:grid-cols-3">
        {items.map((item) => (
          <li key={item.key} className="bg-card space-y-3 rounded-xl border p-6">
            <IconBadge icon={item.icon} />
            <h3 className="font-heading text-lg font-semibold">{t(`${item.key}.title`)}</h3>
            <p className="text-muted-foreground">{t(`${item.key}.text`)}</p>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

export async function Faq() {
  const t = await getTranslations("Landing.faq");
  const keys = ["q1", "q2", "q3", "q4", "q5"] as const;
  return (
    <SectionShell id="questions" title={t("title")}>
      <div className="mx-auto max-w-3xl divide-y rounded-xl border">
        {keys.map((key) => (
          <details key={key} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {t(`${key}.q`)}
              <span
                aria-hidden
                className="text-muted-foreground text-xl transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="text-muted-foreground pt-3">{t(`${key}.a`)}</p>
          </details>
        ))}
      </div>
    </SectionShell>
  );
}

export async function FinalCta() {
  const t = await getTranslations("Landing.cta");
  return (
    <section className="px-6 pb-20">
      <div className="bg-primary text-primary-foreground mx-auto max-w-6xl space-y-5 rounded-2xl px-6 py-14 text-center">
        <Sparkles className="mx-auto size-8 opacity-80" />
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-balance">
          {t("title")}
        </h2>
        <p className="text-primary-foreground/80 text-lg">{t("text")}</p>
        <Button size="lg" variant="secondary" asChild>
          <Link href="/sign-up">{t("button")}</Link>
        </Button>
      </div>
    </section>
  );
}

export async function LandingFooter() {
  const t = await getTranslations("Landing.footer");
  return (
    <footer className="border-t">
      <div className="text-muted-foreground mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm">
        <p>
          <span className="font-heading text-foreground font-semibold">AI Website Builder</span>
          {" — "}
          {t("tagline")}
        </p>
        <nav className="flex gap-4">
          <Link href="/sign-in" className="hover:text-foreground">
            {t("signIn")}
          </Link>
          <Link href="/sign-up" className="hover:text-foreground">
            {t("signUp")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
