import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { Move } from "@shared/api";
import type {
  ForesightCandidateGroup,
  ForesightScenario,
} from "@shared/foresight";
import ForesightScenarioSummary, {
  foresightProbabilityLabel,
} from "./ForesightScenarioSummary";

type Props = {
  group: ForesightCandidateGroup;
  bestImmediateScore?: number;
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPreviewMove?: (move: Move) => void;
  previewDisabled?: boolean;
};

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

function branchLabel(branch: ForesightScenario): string {
  const futureMove = branch.futureMove;
  if (!futureMove) return "Current play only";
  const tiles = branch.favorableTiles
    .map((tile) => (tile === "?" ? "blank" : tile))
    .join(" + ");
  const drawLabel = tiles ? `need ${tiles}` : "use kept tiles";
  const alternateCount = branch.alternateDraws?.length ?? 0;
  const alternates = alternateCount
    ? ` · +${alternateCount} draw option${alternateCount === 1 ? "" : "s"}`
    : "";
  const square = coordinate(futureMove.row, futureMove.col);
  return `${futureMove.word} at ${square} ${futureMove.direction} · ${drawLabel}${alternates}`;
}

function branchActionLabel(
  branch: ForesightScenario,
  canPreview: boolean,
  move: Move,
): string {
  const outcome = branch.futureMove?.word ?? "current play";
  if (!canPreview) return `Select ${outcome} continuation`;
  return `Preview ${outcome} using supporting move ${move.word} at ${coordinate(move.row, move.col)}`;
}

export default function ForesightCandidateGroupSummary({
  group,
  bestImmediateScore,
  index,
  open,
  onOpenChange,
  onPreviewMove,
  previewDisabled = false,
}: Props) {
  const move = group.currentMove;
  const moveIdentity = [
    move.word,
    move.row,
    move.col,
    move.direction,
    ...move.tiles
      .map(
        (tile) =>
          `${tile.row},${tile.col}:${tile.letter}:${tile.blank ? 1 : 0}`,
      )
      .sort(),
  ].join("|");
  const [branchSelection, setBranchSelection] = useState({
    moveIdentity: "",
    index: 0,
  });
  const selectedBranchIndex =
    branchSelection.moveIdentity === moveIdentity ? branchSelection.index : 0;
  const selectedBranch = group.branches[selectedBranchIndex];
  const location = coordinate(move.row, move.col);
  const cost = (bestImmediateScore ?? move.score) - move.score;
  const moveLabel = (
    <>
      <span>
        {index + 1}. Play {move.word}
      </span>
      <span className="ml-2 text-primary">{move.score} points</span>
      <span className="ml-2 text-muted-foreground">
        {location} {move.direction}
      </span>
      {cost > 0 && (
        <span className="block text-xs font-medium">
          {cost} {cost === 1 ? "point" : "points"} below Analyze’s best ({bestImmediateScore})
        </span>
      )}
      <span className="block text-xs font-normal text-muted-foreground">
        Keep {move.leftoverRack.map((tile) => tile === "?" ? "blank" : tile).join(" ") || "no tiles"} ·{" "}
        {group.branches.length
          ? `${group.branches.length} next play${group.branches.length === 1 ? "" : "s"}`
          : group.status === "searching"
            ? "searching continuations…"
            : "no continuation found"}
      </span>
    </>
  );
  const canPreview = Boolean(onPreviewMove) && !previewDisabled;

  return (
    <section className="group/candidate rounded-lg border border-border bg-background/70">
      <div className="flex items-stretch gap-1 p-2">
        <button
          type="button"
          aria-label={`${open ? "Collapse" : "Expand"} ${move.word} foresight options`}
          aria-expanded={open}
          onClick={() => onOpenChange(!open)}
          className="shrink-0 rounded-md px-1 text-muted-foreground hover:bg-muted"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
        {onPreviewMove ? (
          <button
            type="button"
            aria-label={`Preview supporting move ${move.word} at ${location}`}
            disabled={previewDisabled}
            onClick={() => onPreviewMove(move)}
            className={[
              "min-w-0 flex-1 rounded-md p-1 text-left text-sm font-bold hover:bg-muted",
              "disabled:cursor-not-allowed disabled:opacity-50",
            ].join(" ")}
          >
            {moveLabel}
          </button>
        ) : (
          <div className="min-w-0 flex-1 p-1 text-sm font-bold">
            {moveLabel}
          </div>
        )}
      </div>
      {open && (
        <div className="space-y-2 border-t border-border p-2">
          {group.branches.length > 0 && (
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Next turn if unblocked · tap to preview this turn
            </p>
          )}
          <div className="space-y-1">
            {group.branches.map((branch, branchIndex) => (
              <button
                key={`${group.id}-${branchIndex}`}
                type="button"
                aria-label={branchActionLabel(branch, canPreview, move)}
                aria-pressed={selectedBranchIndex === branchIndex}
                onClick={() => {
                  setBranchSelection({ moveIdentity, index: branchIndex });
                  if (!previewDisabled) onPreviewMove?.(move);
                }}
                className={[
                  "flex min-h-10 w-full items-center gap-2 rounded-md border px-2 py-2",
                  "text-left text-xs transition-colors",
                  selectedBranchIndex === branchIndex
                    ? "border-premium-tl/70 bg-premium-tl/10 text-foreground"
                    : "border-border/60 bg-background/50 text-muted-foreground hover:bg-background",
                ].join(" ")}
              >
                <span className="shrink-0 font-semibold text-foreground">
                  {branchIndex + 1}
                </span>
                <span className="min-w-0 flex-1 break-words">
                  {branch.futureMove
                    ? branchLabel(branch)
                    : "Current play only"}
                </span>
                <span className="shrink-0 text-right text-[11px]">
                  {branch.futureMove && (branch.requiredDrawCount ? foresightProbabilityLabel(branch) : "No draw")}
                </span>
              </button>
            ))}
            {group.branches.length === 0 && (
              <p className="px-1 py-2 text-xs text-muted-foreground">
                {group.status === "searching"
                  ? "Searching this play's next-turn continuations…"
                  : "No supported continuation was found for this play."}
              </p>
            )}
          </div>
          {selectedBranch && (
            <div className="border-t border-border pt-2">
              <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Next play · option {selectedBranchIndex + 1}
              </p>
              <ForesightScenarioSummary scenario={selectedBranch} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
