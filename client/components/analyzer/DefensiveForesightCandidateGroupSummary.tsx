import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { DefensiveForesightCandidateGroup } from "@shared/foresight-defensive-contract";
import DefensiveWarningSummary from "./DefensiveWarningSummary";

type Props = {
  group: DefensiveForesightCandidateGroup;
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

function warningLabel(code: string): string {
  return code.replace(/_/g, " ");
}

export default function DefensiveForesightCandidateGroupSummary({
  group,
  index,
  open,
  onOpenChange,
}: Props) {
  const move = group.currentMove;
  const [selectedWarningIndex, setSelectedWarningIndex] = useState(0);
  const selectedWarning = group.warnings[selectedWarningIndex];
  return (
    <details
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
      className="group/candidate rounded-lg border border-amber-300/60 bg-background/60"
    >
      <summary className="flex cursor-pointer list-none items-start gap-2 p-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <ChevronDown
          className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open/candidate:rotate-180"
          aria-hidden="true"
        />
        <span className="min-w-0">
          <span>
            {index + 1}. {move ? move.word : "Current position"}
          </span>
          {move ? (
            <>
              <span className="ml-2 text-primary">{move.score} points</span>
              <span className="ml-2 text-muted-foreground">
                {coordinate(move.row, move.col)} {move.direction}
              </span>
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                Leave {move.leftoverRack.join("") || "empty"}
              </span>
            </>
          ) : null}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {group.warnings.length} threat path
            {group.warnings.length === 1 ? "" : "s"}
          </span>
        </span>
      </summary>
      <div className="space-y-2 border-t border-amber-300/60 p-2">
        <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Threat paths
        </p>
        <div className="space-y-1">
          {group.warnings.map((warning, warningIndex) => (
            <button
              key={`${warning.code}-${warningIndex}`}
              type="button"
              aria-pressed={selectedWarningIndex === warningIndex}
              onClick={() => setSelectedWarningIndex(warningIndex)}
              className={`flex min-h-10 w-full items-center gap-2 rounded-md border px-2 py-2 text-left text-xs transition-colors ${
                selectedWarningIndex === warningIndex
                  ? "border-amber-500/70 bg-amber-100/70 text-amber-950"
                  : "border-amber-300/60 bg-background/50 text-muted-foreground hover:bg-amber-50"
              }`}
            >
              <span className="shrink-0 font-semibold text-foreground">
                {warningIndex + 1}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {warningLabel(warning.code)}
              </span>
              <span className="shrink-0 text-[11px] uppercase">
                {warning.confidence}
              </span>
            </button>
          ))}
        </div>
        {selectedWarning ? (
          <div className="border-t border-amber-300/60 pt-2">
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Selected threat · Path {selectedWarningIndex + 1}
            </p>
            <DefensiveWarningSummary warning={selectedWarning} />
          </div>
        ) : null}
      </div>
    </details>
  );
}
