import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Пустое состояние / заглушка раздела. */
export function ComingSoon({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
      <span className="bg-muted flex size-12 items-center justify-center rounded-full">
        <Icon className="text-muted-foreground size-6" />
      </span>
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <p className="text-muted-foreground max-w-sm text-sm">{text}</p>
      {action}
    </div>
  );
}
