import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type GameHeaderProps = {
  label: string;
  actions?: ReactNode;
};

export default function GameHeader({ label, actions }: GameHeaderProps) {
  return (
    <header className="hidden items-center justify-between gap-3 px-3 pt-2 sm:flex sm:px-0 sm:pt-0">
      <Link
        to="/games"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        ← Games
      </Link>
      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
        {label}
      </span>
      {actions ?? <span aria-hidden="true" className="w-16" />}
    </header>
  );
}
