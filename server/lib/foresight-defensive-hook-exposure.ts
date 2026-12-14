import type { DefensiveForesightWarning } from "../../shared/foresight-defensive-contract.js";
import type { DefensiveForesightContext } from "./foresight-defensive-input.js";
import { defensiveWarning } from "./foresight-defensive-warning.js";
import { findHookCandidates } from "./foresight-defensive-hook-candidates.js";
import type { Dictionary } from "./dictionary.js";

export function detectHookExposure(
  context: DefensiveForesightContext,
  dictionary: Dictionary,
): DefensiveForesightWarning[] {
  const move = context.pendingMove;
  if (!move) return [];
  const { routes } = findHookCandidates(context, dictionary);
  if (!routes.length) return [];
  return routes.map((route) => ({
    ...defensiveWarning(
      "HOOK_EXPOSURE",
      "warning",
      "likely",
      [
        {
          source: "dictionary",
          detail: `${route.letter} is available in ${route.availableCount} of ${context.bag.length} unseen tiles.`,
          tiles: [route.letter],
          legalWords: [route.word],
          coordinates: [route.coordinate],
        },
      ],
      `The pending play exposes ${route.word} at ${route.coordinate} to a possible opponent tile.`,
    ),
    affectedCoordinates: [route.coordinate],
    possibleReplies: [route.word],
    probability: context.bag.length
      ? route.availableCount / context.bag.length
      : null,
  }));
}
