import type { DefensiveForesightWarning } from "../../shared/foresight-defensive-contract.js";
import { getPremium } from "../../shared/premiums.js";
import type { Dictionary } from "./dictionary.js";
import { hookTileCount, type DefensiveForesightContext } from "./foresight-defensive-input.js";
import { projectForesightBoard } from "./foresight-board.js";
import { findBoardWords, validHook } from "./foresight-defensive-board-words.js";
import { defensiveWarning } from "./foresight-defensive-warning.js";
const coord = (row: number, col: number) => `${String.fromCharCode(65 + col)}${row + 1}`;
export function detectExistingBoardHooks(
  context: DefensiveForesightContext,
  dictionary: Dictionary,
): DefensiveForesightWarning[] {
  const move = context.pendingMove;
  const board = move?.tiles?.length ? projectForesightBoard(context.board, move) : context.board;
  const occupied = new Set(board.map((tile) => `${tile.row},${tile.col}`));
  const found = new Set<string>(); const warnings: DefensiveForesightWarning[] = [];
  const originals = findBoardWords(context.board);
  for (const line of findBoardWords(board)) {
    const existingRisk = originals.some((old) =>
      old.row === line.row && old.col === line.col && old.direction === line.direction && old.word === line.word
    );
    if (move && line.row === move.row && line.col === move.col && line.direction === move.direction) continue;
    for (const before of [true, false]) { const vertical = line.direction === "vertical";
      const row = line.row + (vertical ? (before ? -1 : line.word.length) : 0);
      const col = line.col + (vertical ? 0 : before ? -1 : line.word.length);
      const square = `${row},${col}`;
      if (row < 0 || row > 14 || col < 0 || col > 14 || occupied.has(square)) continue;
      for (let code = 65; code <= 90; code += 1) {
        const letter = String.fromCharCode(code);
        const count = hookTileCount(context, letter);
        if (!count) continue;
        const word = before ? `${letter}${line.word}` : `${line.word}${letter}`;
        if (found.has(`${word}|${square}`) || !dictionary.isWord(word)) continue;
        if (!validHook(board, coord(row, col), letter, line.direction, word, dictionary)) continue;
        found.add(`${word}|${square}`);
        const premium = getPremium(row, col);
        warnings.push({
          ...defensiveWarning(
            "HOOK_EXPOSURE",
            premium === "tw" || premium === "tl" ? "high" : "warning",
            "possible",
            [{
              source: "dictionary",
              detail: `Board word ${line.word} can extend to ${word}.`,
              tiles: [letter],
              coordinates: [coord(row, col)],
              legalWords: [word],
            }],
            `${line.word} exposes ${word} at ${coord(row, col)}${premium ? ` on ${premium.toUpperCase()}` : ""}.`,
          ),
          existingRisk,
          affectedCoordinates: [coord(row, col)],
          possibleReplies: [word],
          probability: context.bag.length ? count / context.bag.length : null,
        });
      }
    }
  }
  return warnings;
}
