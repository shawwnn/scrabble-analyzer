import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const PLACEMENT_NAV_HEIGHT_CLASS = "h-7 min-h-7";
export const PLACEMENT_ARROW_SIZE_CLASS = "size-7";

export type PlacementPreview = {
  word: string;
  score: number;
  position: number;
  total?: number;
  failed?: boolean;
  disabled: boolean;
  onCycle: (step: -1 | 1) => void;
  onRetry?: () => void;
};

export function PlacementControls({ preview }: { preview: PlacementPreview }) {
  const buttonClass = `grid ${PLACEMENT_ARROW_SIZE_CLASS} shrink-0 place-items-center rounded-lg border border-border bg-background text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50`;

  return (
    <>
      <p
        className="min-w-0 truncate font-semibold"
        title={`${preview.word} · ${preview.score} pts`}
      >
        <span className="mr-2 hidden text-muted-foreground xl:inline">
          Preview
        </span>
        {preview.word} · {preview.score} pts
      </p>
      {preview.total ? (
        preview.total > 1 ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className={buttonClass}
              id="previous-placement"
              aria-label="Previous placement"
              disabled={preview.disabled}
              onClick={() => preview.onCycle(-1)}
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <span
              className="min-w-14 text-center tabular-nums"
              aria-live="polite"
            >
              {preview.position} of {preview.total}
            </span>
            <button
              type="button"
              className={buttonClass}
              id="next-placement"
              aria-label="Next placement"
              disabled={preview.disabled}
              onClick={() => preview.onCycle(1)}
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <span className="shrink-0 text-muted-foreground">Only placement</span>
        )
      ) : (
        <div className="flex shrink-0 items-center gap-1.5">
          <span role="status" className="text-muted-foreground">
            {preview.failed ? "Placements unavailable" : "Loading placements…"}
          </span>
          {preview.failed && preview.onRetry && (
            <button
              type="button"
              className="h-10 rounded-lg px-2 font-bold text-primary"
              onClick={preview.onRetry}
            >
              Retry
            </button>
          )}
        </div>
      )}
    </>
  );
}

export default function PlacementCycler({
  preview,
  message,
  className,
}: {
  preview?: PlacementPreview;
  message?: string;
  className?: string;
}) {
  return (
    <section
      aria-label="Placement preview"
      className={cn(
        `flex ${PLACEMENT_NAV_HEIGHT_CLASS} min-w-0 items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-muted/60 px-3 text-xs leading-5 text-foreground shadow-sm sm:gap-3 sm:px-4 sm:text-sm`,
        className,
      )}
    >
      {preview ? (
        <PlacementControls preview={preview} />
      ) : (
        <p className="min-w-0 truncate text-muted-foreground">{message}</p>
      )}
    </section>
  );
}
