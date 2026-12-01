import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconTile } from "./icon-tile";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** "h1" when it is the whole page (the offline screen); "h2" inside a page. */
  as?: "h1" | "h2";
}

export function EmptyState({ icon, title, description, action, className, as: Heading = "h2" }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-line-strong px-6 py-10 text-center",
        className,
      )}
    >
      <IconTile icon={icon} size={48} />
      <div className="flex min-w-0 max-w-sm flex-col gap-1 wrap-break-word">
        <Heading className="type-h2 m-0">{title}</Heading>
        {description && <p className="type-body m-0 text-fg-2">{description}</p>}
      </div>
      {action && <div className="mt-1 max-w-full">{action}</div>}
    </div>
  );
}
