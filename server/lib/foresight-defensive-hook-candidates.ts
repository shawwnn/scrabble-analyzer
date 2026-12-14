import type { Dictionary } from "./dictionary.js";
import type { DefensiveForesightContext } from "./foresight-defensive-input.js";
import { extensionCoordinate } from "./foresight-defensive-coordinates.js";

export type DefensiveHookCandidates = {
  replies: string[];
  coordinates: string[];
  letters: Set<string>;
};

export function findHookCandidates(
  context: DefensiveForesightContext,
  dictionary: Dictionary,
): DefensiveHookCandidates {
  const move = context.pendingMove;
  const found: DefensiveHookCandidates = {
    replies: [],
    coordinates: [],
    letters: new Set(),
  };
  if (!move) return found;
  for (let code = 65; code <= 90; code += 1) {
    const letter = String.fromCharCode(code);
    if ((context.bagCounts.get(letter) ?? 0) === 0) continue;
    for (const [word, before] of [
      [`${letter}${move.word}`, true],
      [`${move.word}${letter}`, false],
    ] as const) {
      const square = extensionCoordinate(move, before);
      if (square && dictionary.isWord(word)) {
        found.replies.push(word);
        found.coordinates.push(square);
        found.letters.add(letter);
      }
    }
  }
  return found;
}
