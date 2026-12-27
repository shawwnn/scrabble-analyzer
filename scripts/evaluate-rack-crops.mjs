// Compare rack crops using only development games, leaving one game out.
import { readFileSync } from "node:fs";
import { readPixels } from "./generate-screenshot-templates.mjs";
import { locateBoardAndRack } from "../client/lib/screenshot-scanner/geometry.ts";
import { extractBoardGlyph, glyphDistance } from "../client/lib/screenshot-scanner/glyph.ts";
import { extractRackGlyph } from "../client/lib/screenshot-scanner/rack.ts";

const crops = [
  { name: "base", x: 0.22, y: 0.19, w: 20 / 36.43, h: 20 / 36.5 },
  { name: "lower", x: 0.22, y: 0.19, w: 20 / 36.43, h: 0.60 },
  { name: "wide", x: 0.20, y: 0.17, w: 0.60, h: 0.62 },
  { name: "full", x: 0.17, y: 0.15, w: 0.66, h: 0.65 },
];
function crop(image, slot, config) {
  if (config.name === "base") return extractRackGlyph(image, slot);
  const mask = new Uint8Array(400);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const u = config.x + x / 20 * config.w, v = config.y + y / 20 * config.h;
    if (u > 0.73 && v > 0.71) continue;
    const px = Math.round(slot.left + u * slot.width), py = Math.round(slot.top + v * slot.height);
    if (px < 0 || py < 0 || px >= image.width || py >= image.height) continue;
    const i = (py * image.width + px) * 4;
    mask[y * 20 + x] = Number(image.data[i] < 150 && image.data[i + 1] < 150 && image.data[i + 2] < 150);
  }
  return mask;
}
const ids = JSON.parse(readFileSync("screenshot-json/splits.json")).development;
const groups = JSON.parse(readFileSync("screenshot-json/game-groups.json")).groups;
const samples = ids.map(id => {
  const image = readPixels(`screenshot-json/${id}-board-rack-screenshot.jpg`);
  const geometry = locateBoardAndRack(image);
  const label = JSON.parse(readFileSync(`screenshot-json/${id}-board-rack-json.json`));
  return { id, game: groups.find(g => g.pairs.includes(id)).id,
    board: Object.entries(label.board).map(([coordinate, letter]) => {
      const slot = { left: geometry.board.left + (coordinate.charCodeAt(0) - 65) * geometry.cellWidth,
        top: geometry.board.top + (Number(coordinate.slice(1)) - 1) * geometry.cellHeight,
        width: geometry.cellWidth, height: geometry.cellHeight };
      return { letter, masks: crops.map(c => c.name === "base" ? extractBoardGlyph(image, geometry, coordinate) : crop(image, slot, c)) };
    }),
    rack: [...label.rack].map((letter, i) => ({ letter, masks: crops.map(c => crop(image, geometry.rackSlots[i], c)) })) };
});
for (const [cropIndex, config] of crops.entries()) {
  let correct = 0, total = 0, exact = 0, flagged = 0, wrongAccepted = 0;
  for (const game of new Set(samples.map(s => s.game))) {
    const training = samples.filter(s => s.game !== game);
    const templates = [], counts = {};
    for (const tile of training.flatMap(s => s.rack)) {
      if (tile.letter === "?") continue;
      templates.push({ letter: tile.letter, mask: tile.masks[cropIndex] });
      counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
    }
    for (const tile of training.flatMap(s => s.board)) {
      if ((counts[tile.letter] ?? 0) >= 4) continue;
      templates.push({ letter: tile.letter, mask: tile.masks[cropIndex] });
      counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
    }
    for (const sample of samples.filter(s => s.game === game)) {
      let all = true;
      for (const tile of sample.rack) {
        if (tile.letter === "?") { all = false; continue; }
        const letters = new Map();
        for (const t of templates) letters.set(t.letter, Math.min(letters.get(t.letter) ?? Infinity, glyphDistance(tile.masks[cropIndex], t.mask)));
        const [best, next] = [...letters].sort((a, b) => a[1] - b[1]);
        total++;
        if (best[0] === tile.letter) correct++; else all = false;
        if (best[1] > 0.085 || next[1] - best[1] < 0.02) flagged++;
        else if (best[0] !== tile.letter) wrongAccepted++;
      }
      if (all) exact++;
    }
  }
  console.log({ crop: config.name, correct, total, exact, flagged, wrongAccepted });
}
