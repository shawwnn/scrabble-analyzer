import type { PixelImage, Rectangle } from "./geometry.ts";
import type { GlyphMask } from "./glyph.ts";

export function extractRackGlyph(image: PixelImage, slot: Rectangle): GlyphMask {
  const mask = new Uint8Array(400);
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) {
      const px = Math.round(slot.left + (0.22 + x / 36.43) * slot.width);
      const py = Math.round(slot.top + (0.19 + y / 36.5) * slot.height);
      if (px < 0 || py < 0 || px >= image.width || py >= image.height) continue;
      const i = (py * image.width + px) * 4;
      mask[y * 20 + x] = Number(image.data[i] < 150 && image.data[i + 1] < 150 && image.data[i + 2] < 150);
    }
  }
  return mask;
}

export function boardBlueInk(image: PixelImage, cell: Rectangle): "blank" | "normal" | "uncertain" {
  let blue = 0;
  let dark = 0;
  // Score bubbles sit near cell corners and use a darker, more saturated blue
  // than the letter ink. Sample the glyph area and count only the lighter ink.
  for (let y = Math.max(0, Math.ceil(cell.top + cell.height * 0.23)); y < Math.min(image.height, cell.top + cell.height * 0.69); y++) {
    for (let x = Math.max(0, Math.ceil(cell.left + cell.width * 0.28)); x < Math.min(image.width, cell.left + cell.width * 0.72); x++) {
      const i = (y * image.width + x) * 4;
      const [r, g, b] = [image.data[i], image.data[i + 1], image.data[i + 2]];
      if (b > r + 25 && b > g + 15 && r >= 65 && r < 180 && g >= 145) blue++;
      else if (r < 150 && g < 150 && b < 150) dark++;
    }
  }
  if (blue >= 3 && blue > dark * 0.5) return "blank";
  if (blue >= 3 && blue >= dark * 0.15) return "uncertain";
  return "normal";
}
