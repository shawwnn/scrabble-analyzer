import { ArrowRight, History, ScanLine, Upload } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const actions = [
  {
    to: "/analyzer/upload",
    label: "Analyze Screenshot",
    detail: "Upload a board image and analyze it without signing in.",
    icon: Upload,
  },
  {
    to: "/analyzer/manual",
    label: "Open Manual Board",
    detail: "Build a position and find the best play.",
    icon: ScanLine,
  },
  {
    to: "/games",
    label: "Resume a Game",
    detail: "Return to an ongoing annotation game.",
    icon: History,
  },
];

export default function AnalyzerHome() {
  return (
    <section className="tablet-dashboard space-y-6">
      <div className="tablet-dashboard-intro rounded-2xl border border-border bg-card p-6 shadow-sm md:p-8">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ScanLine className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Scrabble Analyzer
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">
              Choose your next move
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
              Analyze a position, review a screenshot, or continue a game from
              one place.
            </p>
          </div>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {actions.map(({ to, label, detail, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={cn(
              "tablet-dashboard-card group rounded-2xl border border-border bg-card p-5 shadow-sm transition",
              "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <Icon className="h-5 w-5 text-primary" />
            <h3 className="mt-4 font-bold">{label}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {detail}
            </p>
            <span className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-primary">
              Open{" "}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
