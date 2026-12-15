import { describe, expect, it } from "vitest";
import { favorableDrawProbabilityWithBlanks } from "./foresight-probability";

describe("favorableDrawProbabilityWithBlanks", () => {
  it("counts rack refill combinations without replacement", () => {
    expect(
      favorableDrawProbabilityWithBlanks(["E", "A", "B"], ["E"], 2),
    ).toBeCloseTo(2 / 3);
  });

  it("counts a blank as a substitute for a required letter", () => {
    expect(
      favorableDrawProbabilityWithBlanks(["J", "?", "A"], ["J"], 1),
    ).toBeCloseTo(2 / 3);
  });

  it("requires duplicate letters or enough blanks for duplicate requirements", () => {
    expect(
      favorableDrawProbabilityWithBlanks(["J", "J", "A"], ["J", "J"], 2),
    ).toBeCloseTo(1 / 3);
    expect(
      favorableDrawProbabilityWithBlanks(["J", "?", "A"], ["J", "J"], 1),
    ).toBe(0);
  });

  it("handles an empty bag and impossible refill sizes", () => {
    expect(favorableDrawProbabilityWithBlanks([], [], 0)).toBe(1);
    expect(favorableDrawProbabilityWithBlanks([], ["A"], 0)).toBe(0);
    expect(favorableDrawProbabilityWithBlanks(["A"], ["A"], 2)).toBeNull();
  });
});
