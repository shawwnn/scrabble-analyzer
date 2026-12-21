import type { PlacedTile } from "@shared/api";
import { boardToAnalysisInput } from "./analysis-input";
import { initialAnalysis } from "./initial-analysis";
import type { HintPosition } from "./hint-session";
import { normalizeRack } from "./rack";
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

export function manualHintPosition(
  board: Record<string, BoardTile>,
  rack: string,
  override = false,
  previewTiles?: PlacedTile[],
): HintPosition | null {
  const source: Record<string, BoardTile> = {};
  const pending: Record<string, BoardTile> = {};
  for (const [key, tile] of Object.entries(board)) {
    if (isRackDraft(tile)) pending[key] = tile;
    else source[key] = tile;
  }
  const tiles = boardToAnalysisInput(pending);
  const letters = [...normalizeRack(rack), ...tiles.map(tile => tile.blank ? "?" : tile.letter)];
  if (!letters.length || letters.length > 7) return null;
  const request = initialAnalysis(boardToAnalysisInput(source), letters, override);
  // A preview replaces only the attempt. The original rack still includes the hidden draft.
  return { turn: "manual", request, tiles: previewTiles ?? tiles };
}
