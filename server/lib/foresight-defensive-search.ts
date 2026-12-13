import {
  groupDefensiveWarnings,
  type DefensiveForesightRequest,
  type DefensiveForesightResponse,
} from "../../shared/foresight-defensive-contract.js";
import type { Dictionary } from "./dictionary.js";
import { defensiveWarning } from "./foresight-defensive-warning.js";
import {
  normalizeDefensiveInput,
  hasDefensiveEvidence,
} from "./foresight-defensive-input.js";
import { compareDefensiveCandidates } from "./foresight-defensive-candidates.js";
import { createThreatReductionWarning } from "./foresight-defensive-candidate-warning.js";
import { collectDefensiveWarnings } from "./foresight-defensive-warning-collection.js";
import { foresightCurrentPlayKey } from "../../shared/foresight.js";

export function searchDefensiveForesight(
  input: DefensiveForesightRequest,
  dictionary: Dictionary,
): DefensiveForesightResponse {
  if (!hasDefensiveEvidence(input)) {
    return {
      status: "unavailable",
      coverage: "unavailable",
      warnings: [
        defensiveWarning(
          "DATA_UNAVAILABLE",
          "info",
          "unavailable",
          [],
          "Provide an opponent move, pending play, or known opponent rack.",
        ),
      ],
      message: "Defensive evidence is unavailable for this position.",
    };
  }
  const context = normalizeDefensiveInput(input);
  const coverage = context.opponentRack?.length
    ? "known-opponent-rack"
    : "pending-play-only";
  const comparisons = compareDefensiveCandidates(context, dictionary);
  const candidateMoves = context.opponentMove
    ? [context.opponentMove]
    : context.candidates.length
      ? context.candidates.slice(0, 5)
      : [context.pendingMove].filter(Boolean);
  const candidateGroups = candidateMoves.map((move) => {
    const candidateContext = context.opponentMove
      ? context
      : { ...context, pendingMove: move };
    const comparison = comparisons.find((item) => item.move === move);
    const warnings = [
      ...collectDefensiveWarnings(candidateContext, dictionary),
      ...(comparison ? [createThreatReductionWarning(comparison)] : []),
    ];
    return {
      id: foresightCurrentPlayKey(move),
      currentMove: move,
      warnings,
      threatGroups: groupDefensiveWarnings(warnings),
    };
  });
  const warnings = candidateGroups.flatMap((group) => group.warnings);
  const recommendedMove = comparisons[0]?.move;
  return warnings.length
    ? { status: "ready", coverage, warnings, recommendedMove, candidateGroups }
    : {
        status: "no-warning",
        coverage,
        warnings: [],
        message: "No actionable defensive threat was found.",
      };
}
