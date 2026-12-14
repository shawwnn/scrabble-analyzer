import { describe, expect, it } from "vitest";
import { createDictionary } from "./dictionary";
import { detectExistingBoardHooks } from "./foresight-defensive-existing-hooks";
import { normalizeDefensiveInput } from "./foresight-defensive-input";

describe("existing board hook exposure", () => {
  it("finds ABIDE from the existing vertical BIDE word", () => {
    const context = normalizeDefensiveInput({
      board: [
        { row: 1, col: 3, letter: "B" },
        { row: 2, col: 3, letter: "I" },
        { row: 3, col: 3, letter: "D" },
        { row: 4, col: 3, letter: "E" },
      ],
      rack: ["R", "V", "N", "I", "T", "A"],
      dictionary: "CSW2024",
      bag: ["A", "A"],
      candidates: [],
      pendingMove: { word: "TE", leftoverRack: ["R", "V", "N", "I", "T", "A"] },
    } as any);
    const warnings = detectExistingBoardHooks(
      context,
      createDictionary(["BIDE", "ABIDE"]),
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({
      code: "HOOK_EXPOSURE",
      possibleReplies: ["ABIDE"],
      affectedCoordinates: ["D1"],
      probability: 1,
    });
  });
});
