import type { DefensiveForesightWarning } from "@shared/foresight-defensive-contract";

type Props = { warning: DefensiveForesightWarning };

export default function DefensiveWarningSummary({ warning }: Props) {
  return (
    <article className="space-y-1 rounded-lg border border-amber-500/40 bg-background p-3 text-xs text-foreground">
      <p>{warning.reason}</p>
      {warning.possibleReplies?.length ? (
        <p>
          Possible replies:{" "}
          <strong>{warning.possibleReplies.join(", ")}</strong>
        </p>
      ) : null}
      {warning.affectedCoordinates?.length ? (
        <p>Affected squares: {warning.affectedCoordinates.join(", ")}</p>
      ) : null}
      {warning.probability !== undefined ? (
        <p>
          Tile availability:{" "}
          {warning.probability === null
            ? "unavailable"
            : `${(warning.probability * 100).toFixed(1)}%`}
        </p>
      ) : null}
      {warning.threatReduction !== undefined ? (
        <p>Threat reduction: {warning.threatReduction}</p>
      ) : null}
      {warning.evidence.map((evidence, index) => (
        <p
          key={`${evidence.source}-${index}`}
          className="text-muted-foreground"
        >
          Evidence: {evidence.detail}
        </p>
      ))}
    </article>
  );
}
