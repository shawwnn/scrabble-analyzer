import { describe, expect, it } from "vitest";
import { createDictionary } from "./dictionary";
import { detectHookExposure } from "./foresight-defensive-hook-exposure";
import { normalizeDefensiveInput } from "./foresight-defensive-input";
import { detectRestrictedHook } from "./foresight-defensive-restricted-hook";

describe("defensive hook exposure", () => {
  it("finds a dictionary-backed prefix extension", () => {
    const context = normalizeDefensiveInput({
      board: [],
      rack: ["A"],
      dictionary: "CSW2024",
      bag: ["T"],
      candidates: [],
      pendingMove: {
        word: "URGENT",
        row: 7,
        col: 7,
        direction: "horizontal",
        leftoverRack: ["A"],
        tiles: [],
      },
    } as any);
    const [warning] = detectHookExposure(
      context,
      createDictionary(["URGENT", "TURGENT"]),
    );
    expect(warning).toMatchObject({
      code: "HOOK_EXPOSURE",
      possibleReplies: ["TURGENT"],
      affectedCoordinates: ["G8"],
    });
  });

  it("marks a single legal extension as restricted", () => {
    const context = normalizeDefensiveInput({
      board: [],
      rack: ["A"],
      dictionary: "CSW2024",
      bag: ["T"],
      candidates: [],
      pendingMove: {
        word: "URGENT",
        row: 7,
        col: 7,
        direction: "horizontal",
        leftoverRack: ["A"],
        tiles: [],
      },
    } as any);
    const [warning] = detectRestrictedHook(
      context,
      createDictionary(["URGENT", "TURGENT"]),
    );
    expect(warning?.code).toBe("RESTRICTED_HOOK");
  });

  it("shows and ranks distinct hook words by unseen tile count", () => {
    const context = normalizeDefensiveInput({
      board: [],
      rack: ["T"],
      dictionary: "CSW2024",
      bag: ["T", "T", "J", "S", "S", "S"],
      candidates: [],
      pendingMove: {
        word: "IVY",
        row: 1,
        col: 12,
        direction: "vertical",
        leftoverRack: ["T"],
        tiles: [],
      },
    } as any);
    const warnings = detectHookExposure(
      context,
      createDictionary(["IVY", "TIVY", "JIVY", "IVYS"]),
    );
    expect(warnings.map((item) => item.possibleReplies?.[0])).toEqual([
      "IVYS",
      "TIVY",
      "JIVY",
    ]);
    expect(warnings.map((item) => item.probability)).toEqual([
      0.5,
      1 / 3,
      1 / 6,
    ]);
    expect(warnings[1]).toMatchObject({ affectedCoordinates: ["M1"] });
    expect(warnings[1]?.evidence[0]?.detail).toContain("2 of 6 unseen tiles");
  });
});
