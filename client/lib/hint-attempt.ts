import type { AnalyzeResponse, PlacedTile } from "@shared/api";
import { isValidCoordinate } from "@shared/coordinates";
import { buildAnalyzerResultsBoard } from "./analyzer-results";
import { validateMove } from "./game-data";

/** Check inventory and geometry only. Dictionary validation still needs every formed word. */
export function scoreDraft(position: Pick<AnalyzeResponse, "board" | "rack">, tiles: PlacedTile[]) {
  const { board } = buildAnalyzerResultsBoard(position.board, []);
  const rack = [...position.rack];
  for (const { row, col, letter, blank } of tiles) {
    if (!isValidCoordinate(row, col) || board[`${row},${col}`] || !/^[A-Z]$/.test(letter)) return null;
    const index = rack.indexOf(blank ? "?" : letter);
    if (index < 0) return null;
    rack.splice(index, 1);
  }
  const pending = buildAnalyzerResultsBoard([], tiles).board;
  if (Object.keys(pending).length !== tiles.length) return null;
  return validateMove(board, pending);
}
