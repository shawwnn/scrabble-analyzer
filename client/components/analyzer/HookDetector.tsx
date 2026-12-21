import { Anchor, X } from "lucide-react";
import { formatCoordinate } from "@shared/coordinates";
import type { useHookDetector } from "@/hooks/useHookDetector";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type Detector = ReturnType<typeof useHookDetector>;

export function HookDetectorTrigger({
  detector,
  disabled,
}: {
  detector: Detector;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className="w-full gap-2"
      disabled={disabled}
      onClick={() => detector.setOpen(true)}
      data-action-id="hook-detector"
    >
      <Anchor className="h-4 w-4" aria-hidden="true" /> Hook Detector
    </Button>
  );
}

export function HookDetectorSelection({ detector }: { detector: Detector }) {
  const line = detector.selected;
  if (!line) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/5 px-3 py-2 text-xs">
      <p role="status">
        <span className="font-semibold">
          {line.direction === "horizontal" ? "Horizontal" : "Vertical"} bingo
          line
        </span>
        {" · "}
        {formatCoordinate(line.row, line.col)} · {line.exampleWord}
        <span className="ml-2 text-muted-foreground">
          Cyan marks open squares, violet marks hooks.
        </span>
      </p>
      <button
        type="button"
        className="inline-flex items-center gap-1 font-semibold text-primary"
        onClick={() => detector.setOpen(true)}
      >
        Change
      </button>
      <button
        type="button"
        aria-label="Clear hook line"
        className="rounded-md p-1 text-muted-foreground"
        onClick={detector.clear}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function HookDetectorSurface({
  detector,
  compact,
}: {
  detector: Detector;
  compact: boolean;
}) {
  const content = (
    <div className="min-h-0 space-y-4 overflow-y-auto pb-3">
      <label className="flex items-center gap-2 text-sm font-semibold">
        Dictionary
        <select
          className="rounded-md border border-border bg-background px-2 py-1"
          value={detector.dictionary}
          onChange={(event) =>
            detector.setDictionary(event.target.value as "CSW2024" | "NWL2023")
          }
        >
          <option value="CSW2024">CSW 2024</option>
          <option value="NWL2023">NWL 2023</option>
        </select>
      </label>
      <p className="text-sm text-muted-foreground">
        Straight lines using seven open squares and at least one existing tile
        in the main word. Examples use any letters, independent of the current
        rack.
      </p>
      {detector.loading && <p role="status">Checking open lines…</p>}
      {detector.error && (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>{detector.error}</p>
          <Button variant="outline" onClick={detector.retry}>
            Retry
          </Button>
        </div>
      )}
      {detector.data && !detector.data.lines.length && (
        <p role="status" className="text-sm text-muted-foreground">
          No dictionary-valid bingo hook lines found.
        </p>
      )}
      {detector.data &&
        (["horizontal", "vertical"] as const).map((direction) => {
          const lines = detector.data!.lines.filter(
            (line) => line.direction === direction,
          );
          return (
            <section key={direction} className="space-y-2">
              <h3 className="font-semibold capitalize">
                {direction} ({lines.length})
              </h3>
              {lines.map((line) => (
                <button
                  key={line.id}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-border p-3 text-left hover:bg-muted"
                  onClick={() => detector.select(line)}
                >
                  <span>
                    <span className="block font-semibold">
                      {line.exampleWord}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Hook{" "}
                      {line.hooks
                        .map((tile) => formatCoordinate(tile.row, tile.col))
                        .join(", ")}
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-primary">
                    {formatCoordinate(line.row, line.col)}
                  </span>
                </button>
              ))}
            </section>
          );
        })}
    </div>
  );
  const description = "Find straight horizontal and vertical bingo hooks.";
  if (compact)
    return (
      <Drawer open={detector.open} onOpenChange={detector.setOpen}>
        <DrawerContent standard className="px-4">
          <DrawerHeader className="px-0 pt-0 text-left">
            <DrawerTitle>Hook Detector</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          {content}
        </DrawerContent>
      </Drawer>
    );
  return (
    <Sheet open={detector.open} onOpenChange={detector.setOpen}>
      <SheetContent
        side="right"
        className="flex w-[min(90vw,30rem)] flex-col sm:max-w-none"
      >
        <SheetHeader className="pr-8 text-left">
          <SheetTitle>Hook Detector</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        {content}
      </SheetContent>
    </Sheet>
  );
}
