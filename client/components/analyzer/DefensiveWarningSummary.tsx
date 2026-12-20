import type { DefensiveForesightWarning } from "@shared/foresight-defensive-contract";

type Props = { warning: DefensiveForesightWarning; compact?: boolean };

export default function DefensiveWarningSummary({
  warning,
  compact = false,
}: Props) {
  if (compact) {
    const reply = warning.possibleReplies?.join(", ") ?? warning.reason;
    const coordinates = warning.affectedCoordinates?.join(", ") ?? "—";
    const availability =
      warning.probability == null
        ? "—"
        : `${(warning.probability * 100).toFixed(1)}%`;
    return (
      <details className="rounded-lg border border-amber-500/40 bg-background text-xs">
        <summary
          className="flex min-h-9 cursor-pointer items-center gap-3 px-3 py-2"
          aria-label={`${reply} at ${coordinates}; unseen share ${availability}`}
        >
          <strong className="min-w-0 flex-1 break-words">{reply}</strong>
          <span className="shrink-0 text-muted-foreground">{coordinates}</span>
          <span className="shrink-0 font-semibold text-amber-200">
            {availability}
          </span>
        </summary>
        <div className="space-y-1 border-t border-amber-500/20 px-3 py-2">
          <p>{warning.reason}</p>
          {warning.evidence.map((evidence, index) => (
            <p
              key={`${evidence.source}-${index}`}
              className="text-muted-foreground"
            >
              {evidence.detail}
            </p>
          ))}
        </div>
      </details>
    );
  }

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
          Share of unseen tiles:{" "}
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
