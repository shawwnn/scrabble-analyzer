import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { locateRack, regularizeRackEdges, type PixelImage } from "../client/lib/screenshot-scanner/geometry";
import { scanPixels } from "../client/lib/screenshot-scanner/scan";

describe("rack edge recognition", () => {
  it("restores clipped edge crops using the interior tile spacing", () => {
    const slots = [18, 94, 175, 257, 338, 420, 501].map((left, index) => ({
      left, top: 1044, width: [69, 74, 75, 74, 75, 74, 68][index],
      height: [69, 74, 75, 74, 75, 74, 68][index],
    }));
    const corrected = regularizeRackEdges(slots, 588);
    expect(corrected[0]).toEqual({ left: 13, top: 1044, width: 74, height: 74 });
    expect(corrected[6]).toEqual({ left: 502, top: 1044, width: 74, height: 74 });
    expect(corrected[3]).toEqual(slots[3]);
    expect(regularizeRackEdges(slots.slice(0, 3), 588)).toEqual(slots.slice(0, 3));
  });

  it("reads the final D in the supplied rack crop without a review flag", () => {
    // Only the rack strip is retained from the supplied screenshot. The board
    // area is synthetic so this fixture contains no player information.
    const crop = gunzipSync(readFileSync(new URL("./regressions/rack-edge.rgba.gz", import.meta.url)));
    const width = 588, height = 1125;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) data.set([100, 130, 180, 255], i);
    data.set(crop, 1038 * width * 4);
    const image: PixelImage = { width, height, data };
    const board = { left: 20.285714, top: 458.285714, width: 546.428571, height: 546.428571 };
    const { slots, band } = locateRack(image, board);
    const result = scanPixels(image, {
      board, rackSlots: slots, cellWidth: board.width / 15, cellHeight: board.height / 15,
      evidence: { redRowBands: [], redColumnBands: [], rackBand: { left: 0, top: band.start, width, height: band.end - band.start + 1 } },
    });
    expect(result.position.rack).toBe("IEIENRD");
    expect(result.flags.filter(flag => flag.location.startsWith("rack-"))).toEqual([]);
  });
});
