import type { DefensiveForesightWarning } from "../../shared/foresight-defensive-contract.js";
import type { DefensiveForesightContext } from "./foresight-defensive-input.js";
import { defensiveWarning } from "./foresight-defensive-warning.js";
import { findHookCandidates } from "./foresight-defensive-hook-candidates.js";
import type { Dictionary } from "./dictionary.js";

export function detectRestrictedHook(
  context: DefensiveForesightContext,
  dictionary: Dictionary,
): DefensiveForesightWarning[] {
  const { routes } = findHookCandidates(
    context,
    dictionary,
  );
  if (routes.length !== 1) return [];
  const [route] = routes;
  return [
    {
      ...defensiveWarning(
        "RESTRICTED_HOOK",
        "info",
        "possible",
        [
          {
            source: "board-geometry",
            detail:
              "Only one legal extension survives the current bag and dictionary snapshot.",
            tiles: [route.letter],
            coordinates: [route.coordinate],
            legalWords: [route.word],
          },
        ],
        `The pending play leaves a restricted hook: ${route.word}.`,
      ),
      affectedCoordinates: [route.coordinate],
      possibleReplies: [route.word],
    },
  ];
}
