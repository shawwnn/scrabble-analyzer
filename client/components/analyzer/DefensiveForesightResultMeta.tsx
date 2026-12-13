import type { DefensiveForesightResponse } from "@shared/foresight-defensive-contract";

type Props = { result: DefensiveForesightResponse };

const coverageLabel = {
  "known-opponent-rack": "known opponent rack",
  "pending-play-only": "pending play and dictionary",
  unavailable: "unavailable evidence",
} as const;

export default function DefensiveForesightResultMeta({ result }: Props) {
  return (
    <div className="mb-2 space-y-1 text-xs text-muted-foreground">
      <p>Evidence coverage: {coverageLabel[result.coverage]}.</p>
      {result.recommendedMove ? (
        <p>
          Recommended block:{" "}
          <strong className="text-foreground">
            {result.recommendedMove.word}
          </strong>{" "}
          for {result.recommendedMove.score} points.
        </p>
      ) : null}
    </div>
  );
}
