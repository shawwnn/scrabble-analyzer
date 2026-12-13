import { describe, expect, it } from "vitest";
import { createObservedDefensiveMove } from "./defensive-game-move";

describe("observed defensive move adapter", () => {
  it("preserves visible score, blanks, and word evidence", () => {
    const move = createObservedDefensiveMove(
      {
        "7,7": { letter: "A", points: 1, wildcard: true },
        "7,8": { letter: "V", points: 4 },
      },
      {
        status: "valid",
        reason: "1 word formed.",
        score: 15,
        words: ["AVA", "AA"],
        affectedKeys: ["7,7", "7,8"],
      },
    );
    expect(move).toMatchObject({
      word: "AVA",
      score: 15,
      rackTilesUsed: 2,
      direction: "horizontal",
      crosswords: ["AA"],
    });
    expect(move?.tiles[0]?.blank).toBe(true);
  });
});
