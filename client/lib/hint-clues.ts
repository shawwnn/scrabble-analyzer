import type { BoardTileInput, Move } from "@shared/api";
import { BOARD_SIZE } from "@shared/coordinates";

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
