import type { Move, PlacedTile } from "@shared/api";
import type { BoardTile, MoveValidation } from "@/lib/game-data";

export function createObservedDefensiveMove(
  pending: Readonly<Record<string, BoardTile>>,
  validation: MoveValidation,
): Move | null {
  const entries = Object.entries(pending);
  const word = validation.words[0];
  if (validation.status !== "valid" || !entries.length || !word) return null;
  const tiles = entries.map(([key, tile]) => {
    const [row, col] = key.split(",").map(Number);
    return {
      row,
      col,
      letter: tile.letter,
      ...(tile.wildcard ? { blank: true } : {}),
    } satisfies PlacedTile;
  });
  const horizontal = tiles.every((tile) => tile.row === tiles[0]?.row);
  const ordered = [...tiles].sort((left, right) =>
    horizontal ? left.col - right.col : left.row - right.row,
  );
  const firstTile = ordered[0];
  if (!firstTile) return null;
  return {
    word,
    wordLength: word.length,
    row: firstTile.row,
    col: firstTile.col,
    direction: horizontal ? "horizontal" : "vertical",
    firstTile,
    tiles,
    rackTilesUsed: tiles.length,
    leftoverRack: [],
    hooks: [],
    boardTilesUsed: [],
    bingo: tiles.length === 7,
    bingoBonus: tiles.length === 7 ? 50 : 0,
    score: validation.score,
    crosswords: validation.words.slice(1),
  };
}
