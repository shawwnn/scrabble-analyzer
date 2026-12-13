import type { ForesightCandidateGroup } from "@shared/foresight";
import ForesightScenarioSummary from "./ForesightScenarioSummary";

type Props = {
  group: ForesightCandidateGroup;
  index: number;
};

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

export default function ForesightCandidateGroupSummary({ group, index }: Props) {
  const move = group.currentMove;
  return (
    <details open={index === 0} className="rounded-lg border border-border bg-background/70">
      <summary className="cursor-pointer list-none p-3 text-sm font-bold">
        <span>{index + 1}. {move.word}</span>
        <span className="ml-2 text-primary">{move.score} points</span>
        <span className="ml-2 text-muted-foreground">
          {coordinate(move.row, move.col)} {move.direction}
        </span>
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          Leave {move.leftoverRack.join("") || "empty"} · {group.branches.length} branch
          {group.branches.length === 1 ? "" : "es"}
        </span>
      </summary>
      <div className="space-y-2 border-t border-border p-2">
        {group.branches.map((branch, branchIndex) => (
          <div key={`${group.id}-${branchIndex}`}>
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Branch {branchIndex + 1}
            </p>
            <ForesightScenarioSummary scenario={branch} />
          </div>
        ))}
      </div>
    </details>
  );
}
