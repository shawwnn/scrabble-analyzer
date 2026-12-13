import type { DefensiveForesightResponse } from "../../shared/foresight-defensive-contract.js";
import type { DefensiveForesightRequest } from "../../shared/foresight-defensive-contract.js";
import type { Dictionary } from "./dictionary.js";
import { defensiveWarning } from "./foresight-defensive-warning.js";
import {
  normalizeDefensiveInput,
  hasDefensiveEvidence,
} from "./foresight-defensive-input.js";
import { detectSmallPlaySignals } from "./foresight-defensive-opponent-signals.js";
import { detectSpecialOpponentSignals } from "./foresight-defensive-special-signals.js";
import { detectHookExposure } from "./foresight-defensive-hook-exposure.js";
import { findOpponentReplyEvidence } from "./foresight-defensive-replies.js";
import { createReplyWarnings } from "./foresight-defensive-reply-warnings.js";
import { compareDefensiveCandidates } from "./foresight-defensive-candidates.js";
import { createThreatReductionWarning } from "./foresight-defensive-candidate-warning.js";
import { detectRestrictedHook } from "./foresight-defensive-restricted-hook.js";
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
  const replyEvidence = findOpponentReplyEvidence(context, dictionary);
  const comparisons = compareDefensiveCandidates(context, dictionary);
  const warnings = [
    ...detectSmallPlaySignals(context),
    ...detectSpecialOpponentSignals(context),
    ...detectHookExposure(context, dictionary),
    ...detectRestrictedHook(context, dictionary),
    ...createReplyWarnings(replyEvidence),
    ...(comparisons[0] ? [createThreatReductionWarning(comparisons[0])] : []),
  ];
  const recommendedMove = comparisons[0]?.move;
  const currentMove = context.pendingMove ?? context.opponentMove ?? recommendedMove ?? null;
  const candidateGroups = currentMove
    ? [{ id: foresightCurrentPlayKey(currentMove), currentMove, warnings }]
    : [];
  return warnings.length
    ? { status: "ready", coverage, warnings, recommendedMove, candidateGroups }
    : {
        status: "no-warning",
        coverage,
        warnings: [],
        message: "No actionable defensive threat was found.",
      };
}
