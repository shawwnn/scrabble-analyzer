import type { BoardTileInput, Move } from "@shared/api";
import { BOARD_SIZE } from "@shared/coordinates";
import { getPremium } from "@shared/premiums";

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
    if (bonus === "dw" || bonus === "tw") clues.add("Look for a word multiplier.");
    if (!blank && (bonus === "dl" || bonus === "tl")) clues.add("Try multiplying a letter’s value.");
  }
  return [...clues];
}
