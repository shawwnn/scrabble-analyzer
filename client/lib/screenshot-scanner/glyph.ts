import type { LocatedGeometry, PixelImage } from "./geometry.ts";

export type GlyphMask = Uint8Array;
export type GlyphTemplate = { letter: string; mask: GlyphMask };
export type GlyphMatch = { letter: string | null; best: string; distance: number; margin: number; alternatives: string[] };

const SIDE = 20;

export function extractBoardGlyph(image: PixelImage, geometry: LocatedGeometry, coordinate: string): GlyphMask {
  const match = /^([A-O])(1[0-5]|[1-9])$/.exec(coordinate);
  if (!match) throw new Error(`Invalid board coordinate: ${coordinate}`);
  const col = match[1].charCodeAt(0) - 65;
  const row = Number(match[2]) - 1;
  const mask = new Uint8Array(SIDE * SIDE);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const px = Math.round(geometry.board.left + (col + (8 + x) / 36.43) * geometry.cellWidth);
      const py = Math.round(geometry.board.top + (row + (7 + y) / 36.5) * geometry.cellHeight);
      if (px < 0 || py < 0 || px >= image.width || py >= image.height) continue;
      const index = (py * image.width + px) * 4;
      const r = image.data[index];
      const g = image.data[index + 1];
      const b = image.data[index + 2];
      mask[y * SIDE + x] = Number((r < 150 && g < 150 && b < 150) || (b > r + 25 && b > g + 15 && r < 180));
    }
  }
  return mask;
}

export function glyphDistance(actual: GlyphMask, template: GlyphMask): number {
  if (actual.length !== SIDE * SIDE || template.length !== SIDE * SIDE) throw new Error("Glyph masks must be 20 × 20.");
  let best = Infinity;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      let difference = 0;
      for (let y = 0; y < SIDE; y++) {
        for (let x = 0; x < SIDE; x++) {
          const sourceX = x - dx;
          const sourceY = y - dy;
          const shifted = sourceX >= 0 && sourceX < SIDE && sourceY >= 0 && sourceY < SIDE
            ? template[sourceY * SIDE + sourceX] : 0;
          difference += Number(actual[y * SIDE + x] !== shifted);
        }
      }
      best = Math.min(best, difference);
    }
  }
  return best / (SIDE * SIDE);
}

export function matchBoardGlyph(mask: GlyphMask, templates: readonly GlyphTemplate[]): GlyphMatch {
  const byLetter = new Map<string, number>();
  for (const template of templates) {
    const distance = glyphDistance(mask, template.mask);
    byLetter.set(template.letter, Math.min(distance, byLetter.get(template.letter) ?? Infinity));
  }
  const candidates = [...byLetter].sort((a, b) => a[1] - b[1]);
  if (candidates.length < 2) throw new Error("At least two distinct letter templates are required.");
  const [best, next] = candidates;
  const margin = next[1] - best[1];
  return { letter: best[1] <= 0.085 && margin >= 0.02 ? best[0] : null, best: best[0], distance: best[1], margin,
    alternatives: candidates.slice(0, 3).map(([letter]) => letter) };
}
