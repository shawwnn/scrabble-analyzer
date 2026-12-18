import type { BoardTileInput } from "@shared/api";
import { standardTileDistribution } from "@shared/tiles";

/** Visible board and rack tiles are unavailable for a future draw. */
export function deriveFutureWordBag(board: BoardTileInput[], rack: string[]): string[] {
  const counts = { ...standardTileDistribution };
  for (const tile of board) {
    const letter = tile.blank ? "?" : tile.letter.toUpperCase();
    counts[letter] = Math.max(0, counts[letter] - 1);
  }
  for (const tile of rack) {
    const letter = tile.toUpperCase();
    counts[letter] = Math.max(0, counts[letter] - 1);
  }
  return Object.entries(counts).flatMap(([letter, count]) => Array(count).fill(letter) as string[]);
}
