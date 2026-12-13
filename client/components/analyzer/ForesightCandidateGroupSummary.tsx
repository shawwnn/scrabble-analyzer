import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { ForesightCandidateGroup } from "@shared/foresight";
import ForesightScenarioSummary from "./ForesightScenarioSummary";

type Props = {
  group: ForesightCandidateGroup;
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

export default function ForesightCandidateGroupSummary({
  group,
  index,
  open,
  onOpenChange,
}: Props) {
  const move = group.currentMove;
  const [openBranchIndex, setOpenBranchIndex] = useState<
    number | null | undefined
  >(undefined);

  function handleBranchToggle(branchIndex: number, nextOpen: boolean): void {
    setOpenBranchIndex((current) => {
      if (nextOpen) return branchIndex;
      if (current === branchIndex) return null;
      return current;
    });
  }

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
            {group.branches.length} branch
            {group.branches.length === 1 ? "" : "es"}
          </span>
        </span>
      </summary>
      <div className="space-y-2 border-t border-border p-2">
        {group.branches.map((branch, branchIndex) => (
          <details
            key={`${group.id}-${branchIndex}`}
            open={
              openBranchIndex === undefined
                ? branchIndex === 0
                : openBranchIndex === branchIndex
            }
            onToggle={(event) =>
              handleBranchToggle(branchIndex, event.currentTarget.open)
            }
            className="group/branch rounded-md border border-border/60 bg-background/50"
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 px-2 py-2 text-xs font-semibold [&::-webkit-details-marker]:hidden">
              <ChevronDown
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open/branch:rotate-180"
                aria-hidden="true"
              />
              <span>Branch {branchIndex + 1}</span>
              <span className="ml-auto font-normal text-muted-foreground">
                {branch.favorableTiles.length
                  ? branch.favorableTiles.join(", ")
                  : "No draw required"}
              </span>
            </summary>
            <div className="px-2 pb-2">
              <ForesightScenarioSummary scenario={branch} />
            </div>
          </details>
        ))}
      </div>
    </details>
  );
}
