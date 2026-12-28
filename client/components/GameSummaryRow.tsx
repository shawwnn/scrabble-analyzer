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
  desktop?: { score: ReactNode; detail?: ReactNode };
};

export default function GameSummaryRow({
  href,
  avatar,
  title,
  badge,
  summary,
  date,
  actions,
  desktop,
}: GameSummaryRowProps) {
  return (
    <article
      className={cn(
        "tablet-game-row group relative flex items-center gap-3 p-3 transition",
        desktop && "lg:pr-32",
        "hover:bg-muted/35 sm:gap-4 sm:px-4 sm:py-3.5",
      )}
    >
      <Link
        to={href}
        className={cn(
          "tablet-game-link flex min-w-0 flex-1 items-center gap-3 pr-20 sm:gap-4 sm:pr-24",
          desktop && "game-list-columns lg:pr-0",
        )}
      >
        <div className={cn("contents", desktop && "lg:hidden")}>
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
              <h2 className="truncate text-sm font-bold sm:text-base">
                {title}
              </h2>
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
        </div>
        {desktop && (
          <>
            <div className="hidden min-w-0 lg:block">
              <p className="truncate font-semibold">{title}</p>
              {desktop.detail && (
                <p className="text-xs text-muted-foreground">
                  {desktop.detail}
                </p>
              )}
            </div>
            <span className="hidden font-semibold tabular-nums lg:block">
              {desktop.score}
            </span>
            <span className="hidden lg:block">{badge}</span>
            <span className="hidden text-xs text-muted-foreground lg:inline-flex">
              {date}
            </span>
          </>
        )}
      </Link>
      {desktop && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 p-1 text-primary lg:block"
        >
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
      {actions && (
        <div
          className={cn(
            "tablet-game-actions absolute right-3 top-2 flex items-center gap-1 sm:right-4 sm:top-3",
            desktop && "lg:right-10 lg:top-1/2 lg:-translate-y-1/2",
          )}
        >
          {actions}
        </div>
      )}
    </article>
  );
}

export function GameListColumns() {
  return (
    <div
      aria-hidden="true"
      className="game-list-columns hidden border-b border-border bg-muted/35 px-4 py-2 text-xs font-semibold text-muted-foreground lg:grid"
    >
      <span>Opponent</span>
      <span>Score</span>
      <span>Turn</span>
      <span>Updated</span>
    </div>
  );
}
