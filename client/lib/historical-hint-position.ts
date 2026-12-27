import type { PersistedGame } from "./game-api";
import { normalizeRack } from "./rack";

export function historicalHintSource(game: PersistedGame, turnId: string) {
  const turns = [...game.turns].sort((a, b) => a.turnNumber - b.turnNumber);
  const index = turns.findIndex(turn => turn.id === turnId);
  if (index < 0) return null;
  const turn = turns[index];
  const previous = turns[index - 1];
  if (turn.turnNumber !== 1 && (!previous || previous.turnNumber !== turn.turnNumber - 1)) return null;
  const board = previous?.boardAfter ?? (turn.turnNumber === 1 ? {} : null);
  if (!board) return null;
  const letters = turn.rackBefore?.map(tile => tile.wildcard ? "?" : tile.letter).join("");
  const rack = letters && normalizeRack(letters) === letters ? letters : "";
  return { turn, board, rack };
}
