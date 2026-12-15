import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { Move } from "@shared/api";
import type { ForesightCandidateGroup } from "@shared/foresight";
import ForesightScenarioSummary, {
  foresightProbabilityLabel,
} from "./ForesightScenarioSummary";

type Props = {
  group: ForesightCandidateGroup;
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPreviewMove?: (move: Move) => void;
  previewDisabled?: boolean;
};

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

export default function ForesightCandidateGroupSummary({
  group,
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

  return (
    <details
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
      className="group/candidate rounded-lg border border-border bg-background/70"
    >
      <summary className="flex cursor-pointer list-none items-start gap-2 p-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <ChevronDown
          className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open/candidate:rotate-180"
          aria-hidden="true"
        />
        <span className="min-w-0">
          <span>
            {index + 1}. {move.word}
          </span>
          <span className="ml-2 text-primary">{move.score} points</span>
          <span className="ml-2 text-muted-foreground">
            {coordinate(move.row, move.col)} {move.direction}
          </span>
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            Leave {move.leftoverRack.join("") || "empty"} ·{" "}
            {group.branches.length
              ? `${group.branches.length} distinct future word${group.branches.length === 1 ? "" : "s"}`
              : group.status === "searching"
                ? "searching continuations…"
                : "no continuation found"}
          </span>
        </span>
      </summary>
      <div className="space-y-2 border-t border-border p-2">
        {onPreviewMove && (
          <button
            type="button"
            disabled={previewDisabled}
            onClick={() => onPreviewMove(move)}
            className="min-h-9 rounded-md border border-primary/40 px-3 text-xs font-semibold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Preview {move.word} at {coordinate(move.row, move.col)}
          </button>
        )}
        {group.branches.length > 0 && (
          <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Next-turn options · certainty, probability, then points
          </p>
        )}
        <div className="space-y-1">
          {group.branches.map((branch, branchIndex) => (
            <button
              key={`${group.id}-${branchIndex}`}
              type="button"
              aria-pressed={selectedBranchIndex === branchIndex}
              onClick={() =>
                setBranchSelection({ moveIdentity, index: branchIndex })
              }
              className={`flex min-h-10 w-full items-center gap-2 rounded-md border px-2 py-2 text-left text-xs transition-colors ${
                selectedBranchIndex === branchIndex
                  ? "border-premium-tl/70 bg-premium-tl/10 text-foreground"
                  : "border-border/60 bg-background/50 text-muted-foreground hover:bg-background"
              }`}
            >
              <span className="shrink-0 font-semibold text-foreground">
                {branchIndex + 1}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {branch.futureMove
                  ? `${branch.futureMove.word} · ${
                      branch.favorableTiles.length
                        ? `draw ${branch.favorableTiles.map((tile) => (tile === "?" ? "blank" : tile)).join(", ")}`
                        : "use leave"
                    }${
                      branch.alternateDraws?.length
                        ? ` · +${branch.alternateDraws.length} draw option${branch.alternateDraws.length === 1 ? "" : "s"}`
                        : ""
                    }`
                  : "Current play only"}
              </span>
              <span className="shrink-0 text-right text-[11px]">
                {branch.futureMove ? foresightProbabilityLabel(branch) : "—"}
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
              Selected continuation · Path {selectedBranchIndex + 1}
            </p>
            <ForesightScenarioSummary scenario={selectedBranch} />
          </div>
        )}
      </div>
    </details>
  );
}
