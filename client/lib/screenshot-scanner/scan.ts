import { locateBoardAndRack, type LocatedGeometry, type PixelImage } from "./geometry.ts";
import { detectOccupancy } from "./occupancy.ts";
import { extractBoardGlyph, matchBoardGlyph, type GlyphTemplate } from "./glyph.ts";
import { boardBlueInk, extractRackGlyph } from "./rack.ts";
import templates from "./templates.json" with { type: "json" };

export type ScanPosition = {
  board: Record<string, string>;
  rack: string;
  wildcards: Record<string, string>;
};
export type ScanFlag = { location: string; reason: string; alternatives?: string[] };
export type ScanResult = { position: ScanPosition; flags: ScanFlag[]; elapsedMs: number };

const boardTemplates: GlyphTemplate[] = templates.board.map(({ letter, mask }) => ({ letter, mask: Uint8Array.from(mask) }));
const rackTemplates: GlyphTemplate[] = templates.rack.map(({ letter, mask }) => ({ letter, mask: Uint8Array.from(mask) }));
// Supply letters absent from the development racks using board examples.
for (const template of boardTemplates) {
  if (!rackTemplates.some(({ letter }) => letter === template.letter)) rackTemplates.push(template);
}

export function scanPixels(image: PixelImage, located?: LocatedGeometry): ScanResult {
  const start = performance.now();
  const geometry = located ?? locateBoardAndRack(image);
  const position: ScanPosition = { board: {}, rack: "", wildcards: {} };
  const flags: ScanFlag[] = [];
  for (const cell of detectOccupancy(image, geometry)) {
    if (cell.state === "empty") continue;
    if (cell.state === "uncertain") flags.push({ location: cell.coordinate, reason: "Tile presence is uncertain" });
    const mask = extractBoardGlyph(image, geometry, cell.coordinate);
    const match = matchBoardGlyph(mask, boardTemplates);
    const col = cell.coordinate.charCodeAt(0) - 65;
    const row = Number(cell.coordinate.slice(1)) - 1;
    const ink = boardBlueInk(image, {
      left: geometry.board.left + col * geometry.cellWidth,
      top: geometry.board.top + row * geometry.cellHeight,
      width: geometry.cellWidth, height: geometry.cellHeight,
    });
    position.board[cell.coordinate] = match.letter ?? match.best;
    if (!match.letter) flags.push({ location: cell.coordinate, reason: "Letter is uncertain" });
    if (ink === "blank") position.wildcards[cell.coordinate] = position.board[cell.coordinate];
    if (ink === "uncertain") flags.push({ location: cell.coordinate, reason: "Blank status is uncertain" });
  }
  for (const [index, slot] of geometry.rackSlots.entries()) {
    const mask = extractRackGlyph(image, slot);
    const ink = mask.reduce((sum, pixel) => sum + pixel, 0);
    if (ink < 12) {
      position.rack += "?";
      flags.push({ location: `rack-${index + 1}`, reason: "Confirm blank rack tile" });
      continue;
    }
    const match = matchBoardGlyph(mask, rackTemplates);
    position.rack += match.letter ?? match.best;
    if (!match.letter) flags.push({ location: `rack-${index + 1}`, reason: "Rack letter is uncertain", alternatives: match.alternatives });
  }
  return { position, flags, elapsedMs: performance.now() - start };
}
