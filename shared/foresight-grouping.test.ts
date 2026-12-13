import { describe, expect, it } from "vitest";
import type { Move } from "./api";
import {
  foresightCurrentPlayKey,
  groupForesightScenarios,
  type ForesightScenario,
} from "./foresight";

const move = (col = 0): Move => ({
  word: "IXIA",
  wordLength: 4,
  row: 0,
  col,
  direction: "vertical",
  firstTile: null,
  tiles: [
    { row: 0, col, letter: "I" },
    { row: 1, col, letter: "X" },
  ],
  rackTilesUsed: 2,
  leftoverRack: ["G", "P", "D"],
  hooks: [],
  boardTilesUsed: [],
  bingo: false,
  bingoBonus: 0,
  score: 31,
  crosswords: [],
});

const scenario = (currentMove: Move, favorableTiles: string[]): ForesightScenario =>
  ({ currentMove, favorableTiles } as ForesightScenario);

describe("groupForesightScenarios", () => {
  it("groups repeated IXIA scenarios and preserves branches", () => {
    const groups = groupForesightScenarios([
      scenario(move(), ["E"]),
      scenario(move(), ["U"]),
      scenario(move(1), ["E"]),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.branches).toHaveLength(2);
  });

  it("is stable when tile order changes", () => {
    const first = move();
    first.tiles.reverse();
    expect(foresightCurrentPlayKey(first)).toBe(foresightCurrentPlayKey(move()));
  });

  it("ranks branches by probability before future score", () => {
    const high = scenario(move(), ["E"]);
    const low = scenario(move(), ["A"]);
    high.drawProbability = 0.8;
    low.drawProbability = 0.1;
    low.rankingScore = 100;
    const [group] = groupForesightScenarios([low, high]);
    expect(group?.branches[0]).toBe(high);
  });
});
