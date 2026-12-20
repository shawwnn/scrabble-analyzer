import { ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  groupDefensiveWarnings,
  type DefensiveForesightCandidateGroup,
  type DefensiveForesightThreatGroup,
} from "@shared/foresight-defensive-contract";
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

function countLabel(group: DefensiveForesightThreatGroup): string {
  return group.code === "HOOK_EXPOSURE" ? "routes" : "findings";
}

export default function DefensiveForesightCandidateGroupSummary({
  group,
  index,
  open,
  onOpenChange,
}: Props) {
  const move = group.currentMove;
  const { access } = group;
  const existing = group.warnings.filter((warning) => warning.existingRisk);
  const current = group.warnings.filter((warning) => !warning.existingRisk);
  const threatGroups = groupDefensiveWarnings(current);
  const first = current.find((warning) => warning.code === "HOOK_EXPOSURE");
  const [selectedThreatGroupIndex, setSelectedThreatGroupIndex] = useState(0);
  const selectedThreatGroup = threatGroups[selectedThreatGroupIndex];
  return (
    <details
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
      className="group/candidate rounded-lg border border-amber-500/40 bg-card"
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
                {move.leftoverRack.length > 0 && `Tiles kept · ${move.leftoverRack.join(" ")}`}
              </span>
            </>
          ) : null}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {threatGroups.length} threat group
            {threatGroups.length === 1 ? "" : "s"}
          </span>
        </span>
      </summary>
      <div className="space-y-2 border-t border-amber-500/30 p-2">
        {access && move && (
          <div className="space-y-1 text-xs">
            <strong>Possible lanes before → after {move.word}</strong>
            <p>Row 1 across a triple word · {access.before.rowOne} → {access.after.rowOne}</p>
            <p>Seven tiles anywhere · {access.before.seven} → {access.after.seven}</p>
            {move.direction === "vertical" && (
              <p>
                Seven tiles down column {String.fromCharCode(65 + move.col)} ·{" "}
                {access.before.columns[move.col]} → {access.after.columns[move.col]}
              </p>
            )}
            <p>Each span counts once if a word fits using unseen tiles. The opponent’s rack is unknown.</p>
          </div>
        )}
        {first && (
          <p className="break-words text-sm">
            Watch for <strong>{first.possibleReplies?.[0]}</strong> at {first.affectedCoordinates?.[0]}.
          </p>
        )}
        <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {threatGroups.length ? "Threats" : "No new threat found. Other replies may exist."}
        </p>
        <div className="space-y-1">
          {threatGroups.map((threatGroup, threatGroupIndex) => (
            <button
              key={threatGroup.id}
              type="button"
              aria-pressed={selectedThreatGroupIndex === threatGroupIndex}
              onClick={() => setSelectedThreatGroupIndex(threatGroupIndex)}
              className={`flex min-h-10 w-full items-center gap-2 rounded-md border px-2 py-2 text-left text-xs transition-colors ${
                selectedThreatGroupIndex === threatGroupIndex
                  ? "border-amber-500/70 bg-amber-500/10 text-foreground"
                  : "border-border/60 bg-background/50 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span className="shrink-0 font-semibold text-foreground">
                {threatGroupIndex + 1}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {warningLabel(threatGroup.code)}
              </span>
              <span className="shrink-0 text-[11px]">
                {threatGroup.count} {countLabel(threatGroup)}
              </span>
              <span className="shrink-0 text-[11px] uppercase">
                {threatGroup.confidence}
              </span>
            </button>
          ))}
        </div>
        {selectedThreatGroup ? (
          <div className="border-t border-amber-500/30 pt-2">
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Selected threat · {warningLabel(selectedThreatGroup.code)}
            </p>
            <div className="space-y-1">
              {selectedThreatGroup.warnings
                .slice(0, 3)
                .map((warning, index) => (
                  <DefensiveWarningSummary
                    key={`${selectedThreatGroup.id}-${index}`}
                    warning={warning}
                    compact={selectedThreatGroup.code === "HOOK_EXPOSURE"}
                  />
                ))}
            </div>
            {selectedThreatGroup.count > 3 ? (
              <details className="rounded-md border border-border/60 px-2 py-1">
                <summary className="cursor-pointer py-1 text-xs text-muted-foreground">
                  Show {selectedThreatGroup.count - 3} more{" "}
                  {selectedThreatGroup.code === "HOOK_EXPOSURE"
                    ? "routes"
                    : "findings"}
                </summary>
                <div className="space-y-1 py-1">
                  {selectedThreatGroup.warnings
                    .slice(3)
                    .map((warning, index) => (
                      <DefensiveWarningSummary
                        key={index}
                        warning={warning}
                        compact={selectedThreatGroup.code === "HOOK_EXPOSURE"}
                      />
                    ))}
                </div>
              </details>
            ) : null}
          </div>
        ) : null}
        {existing.length > 0 && (
          <details>
            <summary className="min-h-10 cursor-pointer py-2 text-xs">
              Already on the board ({existing.length})
            </summary>
            {existing.map((warning, i) => <DefensiveWarningSummary key={i} warning={warning} compact />)}
          </details>
        )}
      </div>
    </details>
  );
}
