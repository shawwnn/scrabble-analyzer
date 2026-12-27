// Development-only experiment. The printed tile value can help distinguish
// visually similar letters. No historical evaluation images are used here.
import { readFileSync } from "node:fs";
import { readPixels } from "./generate-screenshot-templates.mjs";
import { locateBoardAndRack } from "../client/lib/screenshot-scanner/geometry.ts";
import { extractBoardGlyph, glyphDistance } from "../client/lib/screenshot-scanner/glyph.ts";
import { extractRackGlyph } from "../client/lib/screenshot-scanner/rack.ts";

const values = Object.fromEntries([
  ["AEILNORSTU", 1], ["DG", 2], ["BCMP", 3], ["FHVWY", 4],
  ["K", 5], ["JX", 8], ["QZ", 10],
].flatMap(([letters, value]) => [...letters].map(letter => [letter, value])));

function scoreMask(image, slot) {
  const mask = new Uint8Array(400);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const px = Math.round(slot.left + (0.73 + x * 0.012) * slot.width);
    const py = Math.round(slot.top + (0.72 + y * 0.0125) * slot.height);
    if (px < 0 || py < 0 || px >= image.width || py >= image.height) continue;
    const i = (py * image.width + px) * 4;
    mask[y * 20 + x] = Number(image.data[i] < 130 && image.data[i + 1] < 130 && image.data[i + 2] < 130);
  }
  return mask;
}

const ids = JSON.parse(readFileSync("screenshot-json/splits.json")).development;
const grouping = JSON.parse(readFileSync("screenshot-json/game-groups.json")).groups;
const samples = ids.map(id => {
  const image = readPixels(`screenshot-json/${id}-board-rack-screenshot.jpg`);
  const geometry = locateBoardAndRack(image);
  const label = JSON.parse(readFileSync(`screenshot-json/${id}-board-rack-json.json`));
  return { id, game: grouping.find(g => g.pairs.includes(id)).id,
    board: Object.entries(label.board).map(([coordinate, letter]) => ({ letter, mask: extractBoardGlyph(image, geometry, coordinate) })),
    rack: [...label.rack].map((letter, i) => ({ letter, mask: extractRackGlyph(image, geometry.rackSlots[i]), score: scoreMask(image, geometry.rackSlots[i]) })) };
});

const weights = [0, 0.1, 0.25, 0.5, 1];
const results = weights.map(weight => ({ weight, correct: 0, total: 0, exact: 0 }));
const gates = [0.01, 0.02, 0.04, 0.06].flatMap(scoreMargin =>
  [0.02, 0.04, 0.06].map(glyphGap => ({ scoreMargin, glyphGap, correct: 0, total: 0, exact: 0, changes: 0 })));
let scoreCorrect = 0, scoreTotal = 0;
for (const game of new Set(samples.map(s => s.game))) {
  const training = samples.filter(s => s.game !== game);
  const templates = [], counts = {};
  for (const tile of training.flatMap(s => s.rack)) {
    if (!values[tile.letter]) continue;
    templates.push(tile);
    counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
  }
  for (const tile of training.flatMap(s => s.board)) {
    if ((counts[tile.letter] ?? 0) >= 4) continue;
    templates.push(tile);
    counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
  }
  const scores = training.flatMap(s => s.rack).filter(t => values[t.letter]);
  for (const sample of samples.filter(s => s.game === game)) {
    const exact = weights.map(() => true);
    const gateExact = gates.map(() => true);
    for (const tile of sample.rack) {
      if (!values[tile.letter]) { exact.fill(false); continue; }
      const scoreDistances = new Map();
      for (const template of scores) {
        const value = values[template.letter];
        scoreDistances.set(value, Math.min(scoreDistances.get(value) ?? Infinity, glyphDistance(tile.score, template.score)));
      }
      const scoreBest = [...scoreDistances].sort((a, b) => a[1] - b[1])[0]?.[0];
      scoreTotal++; if (scoreBest === values[tile.letter]) scoreCorrect++;
      const distances = templates.map(t => ({ letter: t.letter, distance: glyphDistance(tile.mask, t.mask) }));
      const byLetter = new Map();
      for (const t of distances) byLetter.set(t.letter, Math.min(byLetter.get(t.letter) ?? Infinity, t.distance));
      const glyphs = [...byLetter].sort((a, b) => a[1] - b[1]);
      const scoreRanks = [...scoreDistances].sort((a, b) => a[1] - b[1]);
      const glyphFlagged = glyphs[0][1] > 0.085 || glyphs[1][1] - glyphs[0][1] < 0.02;
      gates.forEach((gate, index) => {
        let letter = glyphs[0][0];
        const alternative = glyphs.find(([candidate]) => values[candidate] === scoreRanks[0][0]);
        if (glyphFlagged && scoreRanks.length > 1 && scoreRanks[1][1] - scoreRanks[0][1] >= gate.scoreMargin &&
          alternative && alternative[1] - glyphs[0][1] <= gate.glyphGap) letter = alternative[0];
        gate.total++;
        if (letter !== glyphs[0][0]) gate.changes++;
        if (letter === tile.letter) gate.correct++; else gateExact[index] = false;
      });
      for (const [index, weight] of weights.entries()) {
        const ranked = distances.map(t => ({ letter: t.letter, distance: t.distance + weight * (scoreDistances.get(values[t.letter]) ?? 1) }))
          .sort((a, b) => a.distance - b.distance);
        const result = results[index];
        result.total++;
        if (ranked[0].letter === tile.letter) result.correct++; else exact[index] = false;
      }
    }
    exact.forEach((value, i) => { if (value) results[i].exact++; });
    gateExact.forEach((value, i) => { if (value) gates[i].exact++; });
  }
}
console.log(JSON.stringify({ scoreCorrect, scoreTotal, results, gates }, null, 2));
