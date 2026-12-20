import type { Move } from "./api";

export function compareMoves(a: Move, b: Move): number {
  if (a.score !== b.score) return b.score - a.score;
  if (a.row !== b.row) return a.row - b.row;
  if (a.col !== b.col) return a.col - b.col;
  if (a.direction !== b.direction) return a.direction === "horizontal" ? -1 : 1;
  if (a.word === b.word) return 0;
  return a.word < b.word ? -1 : 1;
}
