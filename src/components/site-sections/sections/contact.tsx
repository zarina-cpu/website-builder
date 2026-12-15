import { Clock, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Card, SectionIntro, SectionShell } from "../primitives";
import { SocialLinks } from "./socials";
import type { SectionProps } from "./types";

function Row({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <Icon className="mt-0.5 size-5 shrink-0 text-(--site-primary)" aria-hidden />
      <span>{children}</span>
    </li>
  );
}

export function ContactSection({ section, t }: SectionProps<"contact">) {
  const { title, text, email, phone, address, hours, socials } = section.props;
  const split = section.variant === "split";

  const details = (
    <Card className={cn("space-y-6", !split && "mx-auto max-w-xl")}>
      <ul className="space-y-4">
        {phone && (
          <Row icon={Phone}>
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="hover:text-(--site-primary)">
              {phone}
            </a>
          </Row>
        )}
        {email && (
          <Row icon={Mail}>
            <a href={`mailto:${email}`} className="hover:text-(--site-primary)">
              {email}
            </a>
          </Row>
        )}
        {address && <Row icon={MapPin}>{t(address)}</Row>}
        {hours && <Row icon={Clock}>{t(hours)}</Row>}
      </ul>
      {socials && socials.length > 0 && <SocialLinks socials={socials} />}
    </Card>
  );

  return (
    <SectionShell id={section.id} type="contact" className="bg-(--site-muted)">
      {split ? (
        <div className="grid items-start gap-12 lg:grid-cols-2">
          <SectionIntro title={t(title)} subtitle={t(text)} align="left" />
          {details}
        </div>
      ) : (
        <>
          <SectionIntro title={t(title)} subtitle={t(text)} />
          {details}
        </>
      )}
    </SectionShell>
  );
}
