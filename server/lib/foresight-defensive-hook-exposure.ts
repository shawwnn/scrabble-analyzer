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
  const { routes } = findHookCandidates(
    context,
    dictionary,
  );
  if (!routes.length) return [];
  const replies = routes.map((route) => route.word);
  const coordinates = routes.map((route) => route.coordinate);
  const letters = new Set(routes.map((route) => route.letter));
  const probability = context.bag.length
    ? [...letters].reduce(
        (total, letter) => total + (context.bagCounts.get(letter) ?? 0),
        0,
      ) / context.bag.length
    : null;
  return [
    {
      ...defensiveWarning(
        "HOOK_EXPOSURE",
        "warning",
        "likely",
        [
          {
            source: "dictionary",
            detail: "The pending word has a legal opponent extension.",
            legalWords: replies,
            coordinates,
          },
        ],
        `The pending play exposes ${replies.join(", ")} to a possible opponent tile.`,
      ),
      affectedCoordinates: [...new Set(coordinates)],
      possibleReplies: replies,
      probability,
    },
  ];
}
