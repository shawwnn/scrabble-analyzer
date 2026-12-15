import type { ReferenceBoard } from "@shared/reference-continuity";

export function placedTiles(before: ReferenceBoard = {}, after: ReferenceBoard = {}) {
  return Object.entries(after).flatMap(([coordinate, cell]) => {
    if (JSON.stringify(cell) === JSON.stringify(before[coordinate])) return [];
    return [{ coordinate, letter: typeof cell === "string" ? cell : cell.letter,
      blank: typeof cell !== "string" && cell.blank === true }];
  });
}
