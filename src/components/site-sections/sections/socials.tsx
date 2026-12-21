import { ExternalLink } from "lucide-react";

import type { SOCIAL_NETWORKS } from "@/lib/site-schema";
import { cn } from "@/lib/utils";

/** Названия соцсетей. Иконок брендов в lucide нет — показываем подписи. */
export const NETWORK_NAMES: Record<(typeof SOCIAL_NETWORKS)[number], string> = {
  instagram: "Instagram",
  telegram: "Telegram",
  facebook: "Facebook",
  youtube: "YouTube",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  x: "X",
  github: "GitHub",
  whatsapp: "WhatsApp",
};

export function SocialLinks({
  socials,
  className,
}: {
  socials: { network: (typeof SOCIAL_NETWORKS)[number]; href: string }[];
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {socials.map((social, i) => (
        <li key={i}>
          <a
            href={social.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-(--site-border) px-3 py-1.5 text-sm hover:border-(--site-primary) hover:text-(--site-primary)"
          >
            {NETWORK_NAMES[social.network]}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
