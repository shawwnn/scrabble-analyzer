import type { BoardTile } from "./game-data";

// Moves reuse the tile and blank assignment spreads it. Serialization drops this editor-only marker.
const fromRack = Symbol("manual-rack-tile");
type ManualTile = BoardTile & { [fromRack]?: true };

export function markRackDraft(tile: BoardTile): ManualTile {
  return { ...tile, [fromRack]: true };
}

export function isRackDraft(tile: ManualTile): boolean {
  return tile[fromRack] === true;
}
