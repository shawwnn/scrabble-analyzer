import { Clock3 } from "lucide-react";
import {
  PLACEMENT_NAV_HEIGHT_CLASS,
  PlacementControls,
  type PlacementPreview,
} from "@/components/PlacementCycler";
import type { GameStatusMessage } from "@/lib/game-status";
import { cn } from "@/lib/utils";

type LastMoveIndicatorProps = {
  status: GameStatusMessage;
  className?: string;
  preview?: PlacementPreview;
};

export default function LastMoveIndicator({
  status,
  className,
  preview,
}: LastMoveIndicatorProps) {
  const label =
    status.kind === "last-move"
      ? "Last completed move"
      : status.kind === "current-turn"
        ? "Current turn"
        : "Game status";

  return (
    <section
      aria-label={preview ? "Placement preview" : label}
      aria-live={preview ? undefined : "polite"}
      className={cn(
        "flex min-h-10 w-full max-w-full items-center gap-2 overflow-x-auto rounded-xl border border-border bg-muted/60 px-3 py-2 text-xs leading-5 text-foreground shadow-sm sm:min-h-11 sm:gap-3 sm:px-4 sm:py-2.5 sm:text-sm",
        className,
        preview &&
          `${PLACEMENT_NAV_HEIGHT_CLASS} justify-between overflow-hidden py-0 sm:py-0`,
      )}
    >
      {preview ? (
        <PlacementControls preview={preview} />
      ) : (
        <>
          <Clock3
            className="h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="min-w-max whitespace-nowrap font-semibold">
            {status.message}
          </p>
        </>
      )}
    </section>
  );
}
