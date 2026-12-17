import type { LocatedGeometry, PixelImage } from "./geometry.ts";

export type OccupancyState = "occupied" | "empty" | "uncertain";

export type OccupancyCell = {
  coordinate: string;
  state: OccupancyState;
  tileFraction: number;
  tanFraction: number;
  whiteFraction: number;
};

export type OccupancyDifference = {
  coordinate: string;
  expected: "occupied" | "empty";
  actual: OccupancyState;
};

function isTanTile(r: number, g: number, b: number): boolean {
  return r > 195 && g > 190 && b < 210 && r - b > 25 && g - b > 20;
}

function isWhiteTile(r: number, g: number, b: number): boolean {
  return r >= 230 && g >= 230 && b >= 220 && Math.abs(r - g) < 25 && Math.abs(g - b) < 25;
}

export function detectOccupancy(image: PixelImage, geometry: LocatedGeometry): OccupancyCell[] {
  const result: OccupancyCell[] = [];
  const { board, cellWidth, cellHeight } = geometry;
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 15; col++) {
      const coordinate = `${String.fromCharCode(65 + col)}${row + 1}`;
      const x0 = Math.max(0, Math.ceil(board.left + (col + 0.12) * cellWidth));
      const x1 = Math.min(image.width, Math.floor(board.left + (col + 0.88) * cellWidth));
      const y0 = Math.max(0, Math.ceil(board.top + (row + 0.12) * cellHeight));
      const y1 = Math.min(image.height, Math.floor(board.top + (row + 0.88) * cellHeight));
      let pixels = 0;
      let tan = 0;
      let white = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const offset = (y * image.width + x) * 4;
          const r = image.data[offset];
          const g = image.data[offset + 1];
          const b = image.data[offset + 2];
          if (isTanTile(r, g, b)) tan++;
          else if (isWhiteTile(r, g, b)) white++;
          pixels++;
        }
      }
      if (!pixels) throw new Error(`Board square ${coordinate} is outside the image.`);
      const tileFraction = (tan + white) / pixels;
      result.push({
        coordinate,
        state: tileFraction >= 0.55 ? "occupied" : tileFraction <= 0.3 ? "empty" : "uncertain",
        tileFraction,
        tanFraction: tan / pixels,
        whiteFraction: white / pixels,
      });
    }
  }
  return result;
}

export function compareOccupancy(cells: readonly OccupancyCell[], board: Record<string, unknown>): OccupancyDifference[] {
  const differences: OccupancyDifference[] = [];
  for (const cell of cells) {
    const expected = cell.coordinate in board ? "occupied" : "empty";
    if (cell.state !== expected) differences.push({ coordinate: cell.coordinate, expected, actual: cell.state });
  }
  return differences;
}
