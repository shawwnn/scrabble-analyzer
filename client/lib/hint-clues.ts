import type { BoardTileInput, Move } from "@shared/api";
import { BOARD_SIZE } from "@shared/coordinates";
import { getPremium } from "@shared/premiums";
import { tilePoints } from "@shared/tiles";

export const maxHints = 4;
const center = Math.floor(BOARD_SIZE / 2);

export function locationClues(move: Move, board: BoardTileInput[]): string[] {
  const { tiles, direction, crosswords } = move;
  if (!board.length || !tiles.length) return [];
  const clues: string[] = [];
  if (tiles.every(tile => tile.row < center)) clues.push("Explore the upper half of the board.");
  else if (tiles.every(tile => tile.row > center)) clues.push("Explore the lower half of the board.");
  else if (tiles.every(tile => tile.col < center)) clues.push("Explore the left half of the board.");
  else if (tiles.every(tile => tile.col > center)) clues.push("Explore the right half of the board.");
  if (tiles.length > 1 || !crosswords.length) clues.push(`Look for a ${direction} play.`);
  return clues;
}

function occupied(board: BoardTileInput[], row: number, col: number) {
  return board.some(tile => tile.row === row && tile.col === col);
}

export function premiumClues(move: Move, board: BoardTileInput[]): string[] {
  const clues = new Set<string>();
  for (const { row, col, blank } of move.tiles) {
    if (occupied(board, row, col)) continue;
    const bonus = getPremium(row, col);
    if (bonus === "dw") clues.add("Can you reach a double word?");
    if (bonus === "tw") clues.add("Can you reach a triple word?");
    if (!blank && bonus === "tl") clues.add("Can you reach a triple letter?");
    if (!blank && bonus === "dl") clues.add("Can you reach a double letter?");
  }
  return [...clues];
}

export function crosswordClues(move: Move, board: BoardTileInput[]): string[] {
  if (!move.crosswords.length) return [];
  const clues = [`Can you form ${move.crosswords.length + 1} words at once?`];
  if (move.crosswords.length < 2) return clues;

  const horizontal = move.direction === "horizontal";
  const dr = horizontal ? 0 : 1;
  const dc = horizontal ? 1 : 0;
  const parallel = move.tiles.some(({ row, col }) =>
    occupied(move.tiles, row + dr, col + dc) && [-1, 1].some(side => {
      const r = row + side * dc;
      const c = col + side * dr;
      return occupied(board, r, c) && occupied(board, r + dr, c + dc);
    }),
  );
  if (parallel) clues.push("Play alongside an existing word.");
  return clues;
}

const steps = [[0, 1], [0, -1], [1, 0], [-1, 0]];

export function hookClues(move: Move, board: BoardTileInput[]): string[] {
  // Analyze's hooks also include single letters crossed by the main word.
  for (const { row, col } of move.tiles) {
    for (const [dr, dc] of steps) {
      if (occupied(board, row + dr, col + dc) && occupied(board, row + 2 * dr, col + 2 * dc)) {
        const end = dr + dc > 0 ? "front" : "end";
        return [`Can you extend a word at the ${end}?`];
      }
    }
  }
  return [];
}

export function wordClues(move: Move): string[] {
  const clues: string[] = [];
  if (move.bingo) clues.push("Can you use all seven tiles?");
  if (move.wordLength < 4) return clues;
  if (!move.bingo || move.wordLength > 7) clues.push(`Think of a ${move.wordLength}-letter word.`);
  if (move.tiles.length < 2 || move.leftoverRack.length === 0) return clues;

  const [best] = move.tiles.filter(tile => !tile.blank)
    .sort((a, b) => tilePoints[b.letter] - tilePoints[a.letter]);
  if (best) clues.push(`Consider using your ${best.letter}.`);
  return clues;
}

export function tileBonusClues(move: Move, board: BoardTileInput[]): string[] {
  if (move.wordLength < 4 || move.tiles.length < 2) return [];
  const clues: string[] = [];
  const ranked = [...move.tiles].sort((a, b) => tilePoints[b.letter] - tilePoints[a.letter]);
  for (const { row, col, letter, blank } of ranked) {
    if (blank || !tilePoints[letter] || occupied(board, row, col)) continue;
    const bonus = getPremium(row, col);
    if (bonus === "dl") clues.push(`Can you double your ${letter}?`);
    if (bonus === "tl") clues.push(`Can you triple your ${letter}?`);
  }
  return clues;
}

/** Each candidate supplies the same sequence of tiers, from broad to specific. */
export function sequenceClues(candidates: string[][][]): string[] {
  let remaining = candidates;
  const selected: string[] = [];
  for (let tier = 0; tier < (candidates[0]?.length ?? 0); tier++) {
    const options = new Set(remaining.flatMap(candidate => candidate[tier]));
    for (const prior of selected) options.delete(prior);
    if (options.size) {
      let best = "";
      let support: typeof remaining = [];
      for (const clue of options) {
        const matches = remaining.filter(candidate => candidate[tier].includes(clue));
        if (matches.length > support.length) {
          best = clue;
          support = matches;
        }
      }
      selected.push(best);
      if (selected.length === maxHints) return selected;
      remaining = support;
    }
  }
  return selected;
}

/** Candidates are already ranked by Analyze. Only the selected clue text leaves this function. */
export function buildHintClues(
  board: BoardTileInput[],
  candidates: ReadonlyArray<{ move: Move; label?: string | null }>,
): string[] {
  // Even a fixed phrase like “horizontal play” can spell out a candidate.
  const answers = new Set(candidates.map(({ move }) => move.word.toUpperCase()));
  const safe = (clue: string) => !clue.toUpperCase().split(/[^A-Z]+/).some(word => answers.has(word));
  const tiers = candidates.map(({ move }) => {
    const cross = crosswordClues(move, board);
    const words = wordClues(move);
    return [
      [...cross.slice(0, 1), ...locationClues(move, board)],
      [...hookClues(move, board), ...cross.slice(1), ...premiumClues(move, board)],
      words.slice(0, 1),
      [...tileBonusClues(move, board), ...words.slice(1)],
    ].map(options => options.filter(safe));
  });
  let compatible = candidates.map((candidate, i) => ({ label: candidate.label, clues: tiers[i].flat() }));
  return sequenceClues(tiers).map(clue => {
    compatible = compatible.filter(candidate => candidate.clues.includes(clue));
    const label = compatible[0]?.label;
    return label && safe(label) && compatible.every(candidate => candidate.label === label)
      ? `${clue} · ${label}`
      : clue;
  });
}

/** One intentional Hint tap. Checking a placement never calls this function. */
export function advanceHint(clues: readonly string[], unlocked: number) {
  const available = Math.min(maxHints, clues.length);
  if (unlocked >= available) {
    return { unlocked: available, messages: clues.slice(0, available) };
  }
  return { unlocked: unlocked + 1, messages: [clues[unlocked]] };
}
