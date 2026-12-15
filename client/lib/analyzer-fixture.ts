import type { BoardTile } from "@/lib/game-data";
import { parseCoordinate } from "@shared/coordinates";
import { tilePoints } from "@shared/tiles";
import type { ReferenceNotes } from "@shared/reference-notes";

export type AnalyzerFixture = ReferenceNotes & {
  title?: string;
  rack?: string[];
  reviewed?: boolean;
  revision?: number;
  occupied_tiles?: Record<string, string | { letter: string; blank?: boolean }>;
  user_suggested_best_word?: { word?: string; score?: number; reason?: string };
  user_suggested_best_move?: { type?: string; tiles?: string[] };
};

export function fixtureToBoard(
  occupied: Record<string, string | { letter: string; blank?: boolean }> = {},
): Record<string, BoardTile> {
  return Object.fromEntries(Object.entries(occupied).flatMap(([coordinate, letter]) => {
    const parsed = parseCoordinate(coordinate);
    const value = typeof letter === "string" ? letter : letter.letter;
    const wildcard = typeof letter !== "string" && letter.blank === true;
    return parsed ? [[`${parsed.row},${parsed.col}`, {
      letter: value, points: wildcard ? 0 : tilePoints[value] ?? 0, wildcard,
    }]] : [];
  }));
}
