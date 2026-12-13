import type { DefensiveForesightWarning } from "@shared/foresight-defensive-contract";

type Props = { warning: DefensiveForesightWarning };

export default function DefensiveWarningSummary({ warning }: Props) {
  return (
    <article className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold">{warning.code.replace(/_/g, " ")}</p>
        <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase">
          {warning.confidence}
        </span>
      </div>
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
          Tile availability: {warning.probability === null ? "unavailable" : `${(warning.probability * 100).toFixed(1)}%`}
        </p>
      ) : null}
      {warning.threatReduction !== undefined ? (
        <p>Threat reduction: {warning.threatReduction}</p>
      ) : null}
      {warning.evidence.map((evidence, index) => (
        <p key={`${evidence.source}-${index}`} className="text-amber-900/80">
          Evidence: {evidence.detail}
        </p>
      ))}
    </article>
  );
}
