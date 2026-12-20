import { projectForesightBoard } from "./foresight-board.js";
import { validHook } from "./foresight-defensive-board-words.js";
import type { Dictionary } from "./dictionary.js";
import { hookTileCount, type DefensiveForesightContext } from "./foresight-defensive-input.js";
import { extensionCoordinate } from "./foresight-defensive-coordinates.js";

export type DefensiveHookCandidate = {
  word: string;
  coordinate: string;
  letter: string;
  availableCount: number;
};

export type DefensiveHookCandidates = { routes: DefensiveHookCandidate[] };

export function findHookCandidates(
  context: DefensiveForesightContext,
  dictionary: Dictionary,
): DefensiveHookCandidates {
  const move = context.pendingMove;
  const found: DefensiveHookCandidates = { routes: [] };
  if (!move) return found;
  const board = projectForesightBoard(context.board, move);
  for (let code = 65; code <= 90; code += 1) {
    const letter = String.fromCharCode(code);
    const availableCount = hookTileCount(context, letter);
    if (!availableCount) continue;
    for (const [word, before] of [
      [`${letter}${move.word}`, true],
      [`${move.word}${letter}`, false],
    ] as const) {
      const square = extensionCoordinate(move, before);
      if (square && dictionary.isWord(word) && validHook(board, square, letter, move.direction, word, dictionary)) {
        found.routes.push({ word, coordinate: square, letter, availableCount });
      }
    }
  }
  found.routes.sort(
    (left, right) =>
      right.availableCount - left.availableCount ||
      left.word.localeCompare(right.word) ||
      left.coordinate.localeCompare(right.coordinate),
  );
  return found;
}
