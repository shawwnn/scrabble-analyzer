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

export function validHook(
  board: ReadonlyArray<BoardTileInput>,
  square: string,
  letter: string,
  direction: Direction,
  word: string,
  dictionary: { isWord: (word: string) => boolean },
): boolean {
  const row = Number(square.slice(1)) - 1;
  const col = square.charCodeAt(0) - 65;
  if (board.some((tile) => tile.row === row && tile.col === col)) return false;
  return findBoardWords([...board, { row, col, letter }]).every((line) => {
    const horizontal = line.direction === "horizontal";
    const offset = horizontal ? col - line.col : row - line.row;
    if (horizontal ? row !== line.row : col !== line.col) return true;
    if (offset < 0 || offset >= line.word.length) return true;
    return direction === line.direction ? line.word === word : dictionary.isWord(line.word);
  });
}
