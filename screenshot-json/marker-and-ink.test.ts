import { describe, expect, it } from "vitest";
import { locateBoardWithMarkers, redMarkerComponents } from "../client/lib/screenshot-scanner/marker-geometry";
import { boardBlueInk } from "../client/lib/screenshot-scanner/rack";
import type { PixelImage } from "../client/lib/screenshot-scanner/geometry";

function image(width: number, height: number): PixelImage {
  return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) };
}

function paint(im: PixelImage, left: number, top: number, width: number, height: number, rgb: number[]) {
  for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) {
    im.data.set([...rgb, 255], (y * im.width + x) * 4);
  }
}

describe("marker fallback and blank ink", () => {
  it("locates a board from scattered red markers and an intact rack", () => {
    const im = image(720, 1500);
    for (const row of [0, 7, 14]) for (const col of [0, 7, 14]) {
      paint(im, 64 + col * 40, 500 + row * 40, 32, 32, [180, 45, 80]);
    }
    for (let slot = 0; slot < 7; slot++) paint(im, 64 + slot * 84, 1120, 76, 76, [250, 237, 195]);
    expect(redMarkerComponents(im)).toHaveLength(9);
    const geometry = locateBoardWithMarkers(im);
    expect(geometry.cellWidth).toBeCloseTo(40);
    expect(geometry.board.left).toBeCloseTo(59.5);
    expect(geometry.rackSlots).toHaveLength(7);
  });

  it("distinguishes pale blue assigned letters from dark blue score bubbles", () => {
    const im = image(40, 40);
    const cell = { left: 0, top: 0, width: 40, height: 40 };
    paint(im, 15, 12, 5, 12, [115, 179, 228]);
    expect(boardBlueInk(im, cell)).toBe("blank");
    paint(im, 15, 12, 5, 12, [20, 120, 208]);
    expect(boardBlueInk(im, cell)).toBe("normal");
  });
});
