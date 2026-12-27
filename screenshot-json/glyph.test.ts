import { describe, expect, it } from "vitest";
import { glyphDistance, matchBoardGlyph, type GlyphMask } from "./glyph.ts";

function stroke(points: Array<[number, number]>): GlyphMask {
  const mask = new Uint8Array(400);
  for (const [x, y] of points) mask[y * 20 + x] = 1;
  return mask;
}

describe("board glyph template comparison", () => {
  it("allows small glyph shifts and retains a score margin", () => {
    const vertical = stroke(Array.from({ length: 12 }, (_, index) => [9, index + 4]));
    const diagonal = stroke(Array.from({ length: 12 }, (_, index) => [index + 4, index + 4]));
    const shiftedVertical = stroke(Array.from({ length: 12 }, (_, index) => [10, index + 5]));
    expect(glyphDistance(shiftedVertical, vertical)).toBe(0);
    const match = matchBoardGlyph(shiftedVertical, [{ letter: "I", mask: vertical }, { letter: "X", mask: diagonal }]);
    expect(match.letter).toBe("I");
    expect(match.margin).toBeGreaterThan(0.02);
    expect(match.alternatives).toEqual(["I", "X"]);
  });

  it("marks an unlike or ambiguous glyph unknown", () => {
    const vertical = stroke(Array.from({ length: 12 }, (_, index) => [9, index + 4]));
    const horizontal = stroke(Array.from({ length: 12 }, (_, index) => [index + 4, 9]));
    const filled = new Uint8Array(400).fill(1);
    expect(matchBoardGlyph(filled, [{ letter: "I", mask: vertical }, { letter: "T", mask: horizontal }]).letter).toBeNull();
    expect(matchBoardGlyph(vertical, [{ letter: "I", mask: vertical }, { letter: "T", mask: vertical }]).letter).toBeNull();
  });

  it("returns at most three distinct ranked alternatives for review", () => {
    const vertical = stroke(Array.from({ length: 12 }, (_, index) => [9, index + 4]));
    const horizontal = stroke(Array.from({ length: 12 }, (_, index) => [index + 4, 9]));
    const diagonal = stroke(Array.from({ length: 12 }, (_, index) => [index + 4, index + 4]));
    const match = matchBoardGlyph(vertical, [
      { letter: "I", mask: vertical }, { letter: "I", mask: vertical },
      { letter: "T", mask: horizontal }, { letter: "X", mask: diagonal },
    ]);
    expect(match.alternatives[0]).toBe("I");
    expect(new Set(match.alternatives).size).toBe(3);
  });
});
