import type { DefensiveForesightResponse } from "@shared/foresight-defensive-contract";

type Props = { result: DefensiveForesightResponse };

const coverageLabel = {
  "known-opponent-rack": "known opponent rack",
  "pending-play-only": "dictionary checks only. Opponent rack unknown",
  unavailable: "unavailable evidence",
} as const;

export default function DefensiveForesightResultMeta({ result }: Props) {
  return (
    <div className="mb-2 space-y-1 text-xs text-muted-foreground">
      <p>Evidence coverage: {coverageLabel[result.coverage]}.</p>
      <p>Percentages show the share of unseen tiles that fit, including blanks. Opponent odds are unknown.</p>
      {result.recommendedMove ? (
        <p>
          Recommended block:{" "}
          <strong className="text-foreground">
            <p>Percentages show the share of unseen tiles that fit, including blanks. Opponent odds are unknown.</p>
      {result.recommendedMove.word}
          </strong>{" "}
          for {result.recommendedMove.score} points.
        </p>
      ) : null}
    </div>
  );
}
