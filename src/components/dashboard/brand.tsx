import { Sparkles } from "lucide-react";

import { Link } from "@/i18n/navigation";

export function Brand() {
  return (
    <Link href="/" className="font-heading flex items-center gap-2 px-1 font-semibold">
      <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-lg">
        <Sparkles className="size-4" />
      </span>
      AI Website Builder
    </Link>
  );
}
