import { parseCoordinate } from "@shared/coordinates";

export type ReferenceBoard = Record<string, string | { letter: string; blank?: boolean }>;
export type MultiTurnDraft = {
  id: string;
  title: string;
  turns: Array<Record<string, unknown>>;
  source: Record<string, unknown>;
};

export function multiTurnDraftFromGame(id: string, game: Record<string, unknown>): MultiTurnDraft {
  if (!/^full-game-[0-9]{3}$/.test(id) || game.gameId !== id) throw new Error("Invalid game ID.");
  if (typeof game.title !== "string" || !Array.isArray(game.turns)) throw new Error("Invalid game record.");
  const source = structuredClone(game);
  for (const [index, turn] of game.turns.entries()) {
    if (!turn || typeof turn !== "object" || Array.isArray(turn) || turn.turn !== index + 1) {
      throw new Error(`Invalid turn ${index + 1}.`);
    }
    for (const field of ["boardBefore", "boardAfter"] as const) {
      const board = turn[field];
      if (board === undefined) continue;
      if (!board || typeof board !== "object" || Array.isArray(board)) throw new Error(`Invalid ${field}.`);
      for (const [coordinate, cell] of Object.entries(board)) {
        const letter = typeof cell === "string" ? cell :
          cell && typeof cell === "object" && "letter" in cell ? cell.letter : null;
        if (!parseCoordinate(coordinate) || typeof letter !== "string" || !/^[A-Z]$/.test(letter)) {
          throw new Error(`Invalid tile at ${coordinate}.`);
        }
      }
    }
  }
  return { id, title: game.title, turns: source.turns as Array<Record<string, unknown>>, source };
}
