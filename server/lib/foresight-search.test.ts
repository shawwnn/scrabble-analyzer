import { describe, expect, it } from "vitest";
import type { ForesightRequest } from "@shared/foresight";
import { createDictionary } from "./dictionary";
import { searchForesightScenarios } from "./foresight-search";

const candidate = {
  word: "R",
  wordLength: 1,
  row: 7,
  col: 7,
  direction: "horizontal",
  score: 1,
  tiles: [{ row: 7, col: 7, letter: "R" }],
  leftoverRack: ["A", "A", "A", "A", "A", "A"],
} as any;

describe("searchForesightScenarios", () => {
  it("returns a connected future move for a physical draw", () => {
    const input: ForesightRequest = {
      board: [],
      rack: ["R", "A", "A", "A", "A", "A", "A"],
      dictionary: "CSW2024",
      candidates: [candidate],
      bag: ["E"],
      maxDrawTiles: 1,
    };
    const result = searchForesightScenarios(
      input,
      createDictionary(["RE"]),
    );

    expect(result.status).toBe("ready");
    expect(result.scenarios[0]).toMatchObject({
      favorableTiles: ["E"],
      futureMove: { word: "RE" },
      drawProbability: 1,
      probabilityStatus: "calculated",
      expectedFutureScore: 2,
      rankingScore: 3,
      responseStatus: "not-modeled",
    });
  });

  it("uses a supplied intervening response board when provided", () => {
    const result = searchForesightScenarios(
      {
        board: [],
        rack: ["R", "A", "A", "A", "A", "A", "A"],
        dictionary: "CSW2024",
        candidates: [{ ...candidate, bingo: true, leftoverRack: [] }],
        bag: [],
        maxDrawTiles: 7,
        interveningResponse: {
          ...candidate,
          word: "A",
          tiles: [{ row: 6, col: 7, letter: "A" }],
          leftoverRack: [],
        },
      },
      createDictionary(["RE"]),
    );

    expect(result.scenarios[0]?.responseStatus).toBe("provided");
  });

  it("keeps a full-rack discovery candidate without a future draw", () => {
    const result = searchForesightScenarios(
      {
        board: [],
        rack: ["H", "I", "E", "R", "O", "D", "U"],
        dictionary: "CSW2024",
        candidates: [{ ...candidate, word: "HIERODULE", score: 64, bingo: true, leftoverRack: [] }],
        bag: [],
        maxDrawTiles: 2,
      },
      createDictionary(["RE"]),
    );

    expect(result.scenarios[0]).toMatchObject({
      futureMove: null,
      favorableTiles: [],
      drawProbability: 1,
      rankingScore: 64,
    });
  });

  it("caps unique current plays after deduplication", () => {
    const result = searchForesightScenarios(
      {
        board: [],
        rack: ["R", "A", "A", "A", "A", "A", "A"],
        dictionary: "CSW2024",
        candidates: Array.from({ length: 6 }, (_, index) => ({
          ...candidate,
          word: `R${index}`,
          bingo: true,
          leftoverRack: [],
        })),
        bag: [],
      },
      createDictionary(["RE"]),
    );
    expect(result.status).toBe("partial");
    expect(result.candidateGroups).toHaveLength(5);
  });
});
