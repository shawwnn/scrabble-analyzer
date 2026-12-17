import { describe, expect, it } from "vitest";
import {
  duplicateBoardKeys,
  evaluatePosition,
  parsePosition,
  referenceCandidate,
  type Position,
} from "./evaluation.ts";
import { loadFixtures } from "./fixtures.ts";

describe("screenshot-to-JSON fixture foundation", () => {
  it("loads all direct labels and keeps assigned blanks separate", () => {
    const fixtures = loadFixtures();
    expect(fixtures).toHaveLength(5);
    expect(fixtures.reduce((total, item) => total + Object.keys(item.expected.board).length, 0)).toBe(125);
    expect(fixtures.reduce((total, item) => total + item.expected.rack.length, 0)).toBe(35);
    expect(fixtures.flatMap((item) => item.wildcardCoordinates)).toHaveLength(7);
    expect(fixtures[4].expected.board.L7).toBe("U");
    expect(fixtures[4].wildcardCoordinates).toEqual(["L7"]);
  });

  it("finds changed occupancy, letter, blank flag, and rack slot", () => {
    const fixture = loadFixtures()[4];
    const correct = referenceCandidate(fixture.expected, fixture.wildcardCoordinates);
    expect(evaluatePosition(fixture.expected, fixture.wildcardCoordinates, correct).differences).toEqual([]);

    const altered: Position = {
      board: { ...correct.board, N2: "W", A1: "Z", L7: "U" },
      rack: "NRXSFZA",
    };
    delete altered.board.N3;
    const result = evaluatePosition(fixture.expected, fixture.wildcardCoordinates, altered);
    expect(result.exactBoard).toBe(false);
    expect(result.exactRack).toBe(false);
    expect(result.differences.map((item) => `${item.location}:${item.kind}`)).toEqual([
      "A1:extra-tile",
      "N2:wrong-letter",
      "N3:missing-tile",
      "L7:wrong-blank",
      "rack 6:rack-letter",
    ]);
  });

  it("rejects invalid and duplicate source coordinates before comparison", () => {
    expect(duplicateBoardKeys('{"board":{"H8":"A","H8":"B"},"rack":"ABC"}')).toEqual(["H8"]);
    expect(() => parsePosition({ board: { P1: "A" }, rack: "ABC" })).toThrow("Invalid coordinate");
    expect(() => parsePosition({ board: { H8: "AA" }, rack: "ABC" })).toThrow("Invalid board cell");
  });
});
