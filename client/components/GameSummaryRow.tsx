import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

type GameSummaryRowProps = {
  href: string;
  avatar: ReactNode;
  title: string;
  badge?: ReactNode;
  summary: ReactNode;
  date?: ReactNode;
  actions?: ReactNode;
};

export default function GameSummaryRow({
  href,
  avatar,
  title,
  badge,
  summary,
  date,
  actions,
}: GameSummaryRowProps) {
  return (
    <article
      className={cn(
        "tablet-game-row group relative flex items-center gap-3 p-3 transition",
        "hover:bg-muted/35 sm:gap-4 sm:px-4 sm:py-3.5",
      )}
    >
      <Link
        to={href}
        className="tablet-game-link flex min-w-0 flex-1 items-center gap-3 pr-20 sm:gap-4 sm:pr-24"
      >
        <div
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-full",
            "bg-primary/10 text-sm font-bold text-primary",
          )}
        >
          {avatar}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-sm font-bold sm:text-base">{title}</h2>
            {badge}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {summary}
          </p>
        </div>
        {date && (
          <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline-flex">
            {date}
          </span>
        )}
        <ChevronRight
          className={cn(
            "h-4 w-4 shrink-0 text-primary opacity-0 transition",
            "group-hover:opacity-100 group-focus-within:opacity-100",
          )}
        />
      </Link>
      {actions && (
        <div className="tablet-game-actions absolute right-3 top-2 flex items-center gap-1 sm:right-4 sm:top-3">
          {actions}
        </div>
      )}
    </article>
  );
}
