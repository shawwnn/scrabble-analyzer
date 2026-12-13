import { describe, expect, it } from "vitest";
import { createDictionary } from "./dictionary";
import { searchDefensiveForesight } from "./foresight-defensive-search";

describe("searchDefensiveForesight", () => {
  it("returns unavailable instead of inventing a threat", () => {
    const result = searchDefensiveForesight(
      {
        board: [],
        rack: ["A"],
        dictionary: "CSW2024",
        bag: [],
        candidates: [],
      },
      createDictionary([]),
    );
    expect(result.status).toBe("unavailable");
    expect(result.warnings[0]?.code).toBe("DATA_UNAVAILABLE");
  });

  it("combines a small-play and S-signal warning", () => {
    const result = searchDefensiveForesight(
      {
        board: [],
        rack: ["A"],
        dictionary: "CSW2024",
        bag: ["S", "S"],
        candidates: [],
        opponentMove: {
          word: "S",
          score: 15,
          rackTilesUsed: 1,
          bingo: false,
          tiles: [],
        },
      } as any,
      createDictionary([]),
    );
    expect(result.status).toBe("ready");
    expect(result.warnings.map((warning) => warning.code)).toEqual([
      "LOW_SCORE_SMALL_PLAY",
      "MULTIPLE_S_SIGNAL",
      "ENDGAME_SMALL_PLAY",
    ]);
    expect(result.candidateGroups).toHaveLength(1);
    expect(result.candidateGroups?.[0]?.currentMove?.word).toBe("S");
    expect(result.candidateGroups?.[0]?.warnings).toHaveLength(3);
  });
});
