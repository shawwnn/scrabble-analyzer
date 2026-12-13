import type { DefensiveForesightCandidateGroup } from "@shared/foresight-defensive-contract";
import DefensiveWarningSummary from "./DefensiveWarningSummary";

type Props = {
  group: DefensiveForesightCandidateGroup;
  index: number;
};

export default function DefensiveForesightCandidateGroupSummary({
  group,
  index,
}: Props) {
  const move = group.currentMove;
  return (
    <details open={index === 0} className="rounded-lg border border-amber-300/60 bg-background/60">
      <summary className="cursor-pointer list-none p-3 text-sm font-bold">
        {index + 1}. {move ? `${move.word} · ${move.score} points` : "Current position"}
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          {group.warnings.length} threat{group.warnings.length === 1 ? "" : "s"}
        </span>
      </summary>
      <div className="space-y-2 border-t border-amber-300/60 p-2">
        {group.warnings.map((warning, warningIndex) => (
          <details key={`${warning.code}-${warningIndex}`}>
            <summary className="cursor-pointer px-1 py-1 text-xs font-semibold">
              {warning.code.replace(/_/g, " ")}
            </summary>
            <div className="pt-1">
              <DefensiveWarningSummary warning={warning} />
            </div>
          </details>
        ))}
      </div>
    </details>
  );
}
