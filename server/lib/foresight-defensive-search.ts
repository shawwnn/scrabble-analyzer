import {
  groupDefensiveWarnings,
  type DefensiveForesightRequest,
  type DefensiveForesightResponse,
} from "../../shared/foresight-defensive-contract.js";
import { countAccess } from "./foresight-defensive-access.js";
import { buildGrid } from "./board.js";
import { projectForesightBoard } from "./foresight-board.js";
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
  const pending = context.pendingMove;
  const alternatives = context.candidates.filter(
    (move) => !pending || foresightCurrentPlayKey(move) !== foresightCurrentPlayKey(pending),
  );
  const candidateMoves = context.opponentMove
    ? [context.opponentMove]
    : (pending ? [pending, ...alternatives] : alternatives).slice(0, 5);
  const candidateGroups = candidateMoves.map((move) => {
    const candidateContext = context.opponentMove
      ? context
      : { ...context, pendingMove: move };
    const comparison = comparisons.find(
      (item) => foresightCurrentPlayKey(item.move) === foresightCurrentPlayKey(move),
    );
    const warnings = [
      ...collectDefensiveWarnings(candidateContext, dictionary),
      ...(comparison ? [createThreatReductionWarning(comparison)] : []),
    ];
    return {
      id: foresightCurrentPlayKey(move),
      access: move === pending && !context.opponentMove && !context.opponentRack?.length ? {
        before: countAccess(buildGrid(context.board).grid, dictionary, context.bagCounts),
        after: countAccess(buildGrid(projectForesightBoard(context.board, move)).grid, dictionary, context.bagCounts),
      } : undefined,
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
        candidateGroups,
        coverage,
        warnings: [],
        message: "No threat found in these checks. Other replies may exist.",
      };
}
