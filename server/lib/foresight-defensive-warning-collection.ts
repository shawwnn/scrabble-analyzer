import type { DefensiveForesightWarning } from "../../shared/foresight-defensive-contract.js";
import type { Dictionary } from "./dictionary.js";
import type { DefensiveForesightContext } from "./foresight-defensive-input.js";
import { detectSmallPlaySignals } from "./foresight-defensive-opponent-signals.js";
import { detectSpecialOpponentSignals } from "./foresight-defensive-special-signals.js";
import { detectHookExposure } from "./foresight-defensive-hook-exposure.js";
import { detectRestrictedHook } from "./foresight-defensive-restricted-hook.js";
import { findOpponentReplyEvidence } from "./foresight-defensive-replies.js";
import { createReplyWarnings } from "./foresight-defensive-reply-warnings.js";
import { detectExistingBoardHooks } from "./foresight-defensive-existing-hooks.js";

export function collectDefensiveWarnings(
  context: DefensiveForesightContext,
  dictionary: Dictionary,
): DefensiveForesightWarning[] {
  const replies = findOpponentReplyEvidence(context, dictionary);
  return [
    ...detectSmallPlaySignals(context),
    ...detectSpecialOpponentSignals(context),
    ...detectHookExposure(context, dictionary),
    ...detectExistingBoardHooks(context, dictionary),
    ...detectRestrictedHook(context, dictionary),
    ...createReplyWarnings(replies),
  ];
}
