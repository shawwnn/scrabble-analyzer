import { describe, expect, it } from "vitest";
import { GeometryError, locateBoardAndRack, type PixelImage } from "./geometry.ts";

function syntheticBoard(withRack = true, withBottomRight = true, withBottomCenter = true, withTopCenter = true, withBottomLeft = true): PixelImage {
  const width = 720;
  const height = 1500;
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255);
  function square(left: number, top: number, size: number, r: number, g: number, b: number) {
    for (let y = top; y < top + size; y++) {
      for (let x = left; x < left + size; x++) {
        const offset = (y * width + x) * 4;
        data[offset] = r;
        data[offset + 1] = g;
        data[offset + 2] = b;
      }
    }
  }
  for (const y of [500, 1060]) {
    for (const x of [64, 344, 624]) {
      if (!withBottomRight && y === 1060 && x === 624) continue;
      if (!withBottomCenter && y === 1060 && x === 344) continue;
      if (!withTopCenter && y === 500 && x === 344) continue;
      if (!withBottomLeft && y === 1060 && x === 64) continue;
      square(x, y, 32, 180, 45, 80);
    }
  }
  if (withRack) for (let slot = 0; slot < 7; slot++) square(30 + slot * 95, 1120, 76, 250, 237, 195);
  return { width, height, data };
}

describe("native screenshot geometry", () => {
  it("derives a translated 15 × 15 board and seven rack slots from color patterns", () => {
    const result = locateBoardAndRack(syntheticBoard());
    expect(result.board.left).toBeCloseTo(59.5);
    expect(result.board.top).toBeCloseTo(495.5);
    expect(result.cellWidth).toBeCloseTo(40);
    expect(result.cellHeight).toBeCloseTo(40);
    expect(result.rackSlots).toHaveLength(7);
    expect(result.rackSlots[0].left).toBe(28);
    expect(result.rackSlots[6].left).toBe(598);
  });

  it("rejects an incomplete board or missing rack instead of returning shifted coordinates", () => {
    expect(() => locateBoardAndRack(syntheticBoard(true, false, false, true, false))).toThrow(GeometryError);
    expect(() => locateBoardAndRack(syntheticBoard(false))).toThrow(/seven evenly spaced rack tiles/);
  });

  it("locates the board when a played tile covers the bottom-center red marker", () => {
    const result = locateBoardAndRack(syntheticBoard(true, true, false));
    expect(result.board.left).toBeCloseTo(59.5);
    expect(result.board.top).toBeCloseTo(495.5);
    expect(result.evidence.redColumnBands).toHaveLength(3);
    expect(locateBoardAndRack(syntheticBoard(true, true, false, false)).evidence.redColumnBands).toHaveLength(2);
  });

  it("locates the grid when only one bottom red marker remains visible", () => {
    const result = locateBoardAndRack(syntheticBoard(true, false, false));
    expect(result.board.left).toBeCloseTo(59.5);
    expect(result.board.top).toBeCloseTo(495.5);
    expect(result.rackSlots).toHaveLength(7);
  });
});
