import { describe, expect, it } from "vitest";
import {
  duplicateBoardKeys,
  evaluatePosition,
  parsePosition,
  referenceCandidate,
  type Position,
} from "./evaluation.ts";
import { loadFixtures, loadHoldoutFixtures } from "./fixtures.ts";

describe("screenshot-to-JSON fixture foundation", () => {
  it("loads all direct labels and keeps assigned blanks separate", () => {
    const fixtures = loadFixtures();
    expect(fixtures).toHaveLength(10);
    expect(fixtures.map((item) => item.id)).toEqual([1, 2, 3, 4, 5, 8, 9, 17, 18, 23]);
    expect(fixtures.reduce((total, item) => total + Object.keys(item.expected.board).length, 0)).toBe(393);
    expect(fixtures.reduce((total, item) => total + item.expected.rack.length, 0)).toBe(70);
    expect(fixtures.flatMap((item) => item.wildcardCoordinates)).toHaveLength(15);
    expect(fixtures[4].expected.board.L7).toBe("U");
    expect(fixtures[4].wildcardCoordinates).toEqual(["L7"]);
    expect(fixtures[5].expected.board.H5).toBe("J");
    expect(fixtures[5].expected.board.L11).toBe("S");
    expect(fixtures[5].expected.rack).toBe("NCIFZVB");
    expect(fixtures[5].wildcardCoordinates).toEqual(["L11"]);
    expect(fixtures[6].expected.board.L4).toBe("Y");
    expect(fixtures[6].expected.board.E12).toBe("W");
    expect(fixtures[6].expected.rack).toBe("ELIIISN");
    expect(fixtures[6].wildcardCoordinates).toEqual(["E7", "J7"]);
    expect(fixtures[9].expected.rack).toBe("ERINAWO");
    expect(fixtures[9].wildcardCoordinates).toEqual(["D10", "D14"]);
  });

  it("keeps holdouts out of development fixtures", () => {
    expect(loadFixtures()).toHaveLength(10);
    const holdout = loadHoldoutFixtures();
    expect(holdout.map((item) => item.id)).toEqual([7, 11, 13, 14, 19, 21, 24, 26, 27, 29, 32, 34, 35, 37, 38, 39, 40, 41, 42, 43, 44, 45]);
    const developmentIds = new Set(loadFixtures().map((item) => item.id));
    expect(holdout.every((item) => !developmentIds.has(item.id))).toBe(true);
    expect(Object.keys(holdout[0].expected.board)).toHaveLength(52);
    expect(holdout[0].expected.board.J6).toBe("J");
    expect(holdout[0].expected.board.H7).toBe("W");
    expect(holdout[0].expected.rack).toBe("CATNLOY");
    expect(holdout[0].wildcardCoordinates).toEqual(["I8"]);
    expect(holdout[1].expected.rack).toBe("ESEOIYD");
    expect(holdout[1].wildcardCoordinates).toEqual(["E11", "H12"]);
    const pair26 = holdout.find(item => item.id === 26)!;
    expect(pair26.expected.board.I8).toBe("D");
    expect(pair26.expected.board.G10).toBe("M");
    expect(pair26.wildcardCoordinates).toEqual(["I8", "G10"]);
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
