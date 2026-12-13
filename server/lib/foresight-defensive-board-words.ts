import type { BoardTileInput, Direction } from "../../shared/api.js";

export type BoardWordLine = {
  word: string;
  row: number;
  col: number;
  direction: Direction;
};

const key = (row: number, col: number) => `${row},${col}`;

export function findBoardWords(
  board: ReadonlyArray<BoardTileInput>,
): BoardWordLine[] {
  const tiles = new Map(
    board.map((tile) => [key(tile.row, tile.col), tile.letter.toUpperCase()]),
  );
  const words: BoardWordLine[] = [];
  for (const tile of board) {
    for (const [direction, rowStep, colStep] of [
      ["horizontal", 0, 1],
      ["vertical", 1, 0],
    ] as const) {
      if (tiles.has(key(tile.row - rowStep, tile.col - colStep))) continue;
      const letters: string[] = [];
      let row = tile.row;
      let col = tile.col;
      while (tiles.has(key(row, col))) {
        letters.push(tiles.get(key(row, col))!);
        row += rowStep;
        col += colStep;
      }
      if (letters.length > 1)
        words.push({ word: letters.join(""), row: tile.row, col: tile.col, direction });
    }
  }
  return words;
}
