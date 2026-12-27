import { expect, it } from "vitest";
import type { PersistedGame } from "./game-api";
import { historicalHintSource } from "./historical-hint-position";

const turn = (n: number, boardAfter = {}) => ({
  id: String(n), playerId: "p", playerName: "Player", turnNumber: n, move: [],
  words: [], score: 0, hook: null, actionType: "pass" as const, boardAfter,
  passStreakAfter: 0, createdAt: "",
});
const game = (turns: PersistedGame["turns"]) => ({ turns }) as PersistedGame;

it("uses the preceding board and selected rack without changing history", () => {
  const board = { "7,7": { letter: "A", points: 1 } };
  const rack = [{ id: "1", letter: "J", points: 8 }, { id: "2", letter: "Z", points: 0, wildcard: true }];
  const saved = game([{ ...turn(2), rackBefore: rack }, turn(1, board)]);
  const before = structuredClone(saved);
  expect(historicalHintSource(saved, "2")).toMatchObject({ board, rack: "J?" });
  expect(saved).toEqual(before);
});

it("handles a first turn, missing snapshots and gaps", () => {
  expect(historicalHintSource(game([turn(1)]), "1")).toMatchObject({ board: {}, rack: "" });
  expect(historicalHintSource(game([turn(3), turn(1)]), "3")).toBeNull();
  expect(historicalHintSource(game([turn(1)]), "missing")).toBeNull();
});
