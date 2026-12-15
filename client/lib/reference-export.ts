import type { BoardTile } from "./game-data";
import { formatCoordinate } from "@shared/coordinates";

export function serializePosition(board: Record<string, BoardTile>) {
  return Object.fromEntries(Object.entries(board).map(([key, tile]) => {
    const [row, col] = key.split(",").map(Number);
    return [formatCoordinate(row, col),
      tile.wildcard ? { letter: tile.letter, blank: true } : tile.letter];
  }));
}

export function downloadReferenceJson(name: string, data: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
