import { describe, expect, it } from "vitest";
import type { LocatedGeometry, PixelImage } from "./geometry.ts";
import { compareOccupancy, detectOccupancy } from "./occupancy.ts";

function scene(): { image: PixelImage; geometry: LocatedGeometry; paint: (col: number, row: number, color: [number, number, number], width?: number) => void } {
  const width = 300;
  const height = 300;
  const data = new Uint8ClampedArray(width * height * 4);
  const paint = (col: number, row: number, color: [number, number, number], paintedWidth = 20) => {
    for (let y = row * 20; y < row * 20 + 20; y++) {
      for (let x = col * 20; x < col * 20 + paintedWidth; x++) {
        const offset = (y * width + x) * 4;
        data[offset] = color[0];
        data[offset + 1] = color[1];
        data[offset + 2] = color[2];
        data[offset + 3] = 255;
      }
    }
  };
  for (let row = 0; row < 15; row++) for (let col = 0; col < 15; col++) paint(col, row, [218, 222, 236]);
  const geometry: LocatedGeometry = {
    board: { left: 0, top: 0, width, height },
    cellWidth: 20,
    cellHeight: 20,
    rackSlots: [],
    evidence: { redRowBands: [], redColumnBands: [], rackBand: { left: 0, top: 0, width: 0, height: 0 } },
  };
  return { image: { width, height, data }, geometry, paint };
}

describe("native board occupancy", () => {
  it("separates tan and white tiles from empty premium squares and tolerates a small bubble", () => {
    const { image, geometry, paint } = scene();
    paint(0, 0, [249, 236, 191]);
    paint(1, 0, [244, 244, 239]);
    paint(2, 0, [34, 142, 201]);
    paint(0, 0, [34, 142, 201], 4);
    const cells = detectOccupancy(image, geometry);
    expect(cells).toHaveLength(225);
    expect(cells.find((cell) => cell.coordinate === "A1")?.state).toBe("occupied");
    expect(cells.find((cell) => cell.coordinate === "B1")?.state).toBe("occupied");
    expect(cells.find((cell) => cell.coordinate === "C1")?.state).toBe("empty");
    expect(compareOccupancy(cells, { A1: "A", B1: "B" })).toEqual([]);
  });

  it("flags ambiguous color and reports a missed reference tile", () => {
    const { image, geometry, paint } = scene();
    paint(3, 2, [249, 236, 191], 9);
    const cells = detectOccupancy(image, geometry);
    expect(cells.find((cell) => cell.coordinate === "D3")?.state).toBe("uncertain");
    expect(compareOccupancy(cells, { D3: "D", E3: "E" })).toEqual([
      { coordinate: "D3", expected: "occupied", actual: "uncertain" },
      { coordinate: "E3", expected: "occupied", actual: "empty" },
    ]);
  });
});
