import type { BoardTileInput, DictionaryName, Direction } from "./api";

export type HookDetectorRequest = {
  board: BoardTileInput[];
  dictionary: DictionaryName;
};

export type BingoHookLine = {
  id: string;
  direction: Direction;
  row: number;
  col: number;
  /** Existing tiles in the main word, in reading order. */
  hooks: BoardTileInput[];
  /** Empty squares that would take the seven rack tiles. */
  openSquares: Array<{ row: number; col: number }>;
  /** One dictionary-valid example, using any letters for the open squares. */
  exampleWord: string;
};

export type HookDetectorResponse = {
  dictionary: DictionaryName;
  lines: BingoHookLine[];
};
