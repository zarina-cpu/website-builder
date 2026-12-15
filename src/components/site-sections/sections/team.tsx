import { Heading, SectionIntro, SectionShell, SiteImage } from "../primitives";
import type { SectionProps } from "./types";

export function TeamSection({ section, t }: SectionProps<"team">) {
  const { title, subtitle, members } = section.props;
  return (
    <SectionShell id={section.id} type="team">
      <SectionIntro title={t(title)} subtitle={t(subtitle)} />
      <ul className="grid grid-cols-2 gap-8 md:grid-cols-3 lg:grid-cols-4">
        {members.map((member, i) => (
          <li key={i} className="space-y-3 text-center">
            <div className="mx-auto aspect-square w-full max-w-48 overflow-hidden rounded-(--site-radius) bg-(--site-muted)">
              {member.photo && <SiteImage image={member.photo} t={t} />}
            </div>
            <Heading as="h3">{t(member.name)}</Heading>
            <p className="text-sm text-(--site-muted-fg)">{t(member.role)}</p>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}
