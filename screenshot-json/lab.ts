import {
  duplicateBoardKeys,
  evaluatePosition,
  parsePosition,
  parseWildcardCoordinates,
  referenceCandidate,
  type Difference,
  type Evaluation,
  type Position,
} from "./evaluation.ts";
import { locateBoardAndRack, pixelsFromImage, type Rectangle } from "./geometry.ts";
import { compareOccupancy, detectOccupancy, type OccupancyCell, type OccupancyDifference } from "./occupancy.ts";
import { extractBoardGlyph, matchBoardGlyph, type GlyphTemplate } from "./glyph.ts";
import splits from "./splits.json";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing lab element #${id}`);
  return found as T;
}

const caseSelect = element<HTMLSelectElement>("case");
const coordinateInput = element<HTMLInputElement>("coordinate");
const bounds = ["left", "top", "width", "height"].map((id) => element<HTMLInputElement>(id));
const overlay = element<HTMLCanvasElement>("overlay");
const crop = element<HTMLCanvasElement>("crop");
const candidateInput = element<HTMLTextAreaElement>("candidate");
const report = element<HTMLDivElement>("report");
const issues = element<HTMLUListElement>("issues");
const cellLabel = element<HTMLParagraphElement>("cell-label");
const geometryStatus = element<HTMLSpanElement>("geometry-status");
const geometryBatch = element<HTMLPreElement>("geometry-batch");
const occupancyStatus = element<HTMLSpanElement>("occupancy-status");
const occupancyBatch = element<HTMLPreElement>("occupancy-batch");
const letterBatch = element<HTMLPreElement>("letter-batch");

type ActiveCase = { id: number; expected: Position; wildcards: string[]; image: HTMLImageElement };
let active: ActiveCase | null = null;
let lastEvaluation: Evaluation | null = null;
let detectedRack: Rectangle[] = [];
let occupancyCells: OccupancyCell[] = [];
let occupancyDifferences: OccupancyDifference[] = [];

const developmentIds = new Set(splits.development);
const holdoutIds = new Set(splits.holdout);
const pendingIds = new Set(splits.pending);
const jsonUrls = import.meta.glob<string>("./*-board-rack-json.json", { eager: true, query: "?url", import: "default" });
const imageUrls = import.meta.glob<string>("./*-board-rack-screenshot.jpg", { eager: true, query: "?url", import: "default" });
const sources = new Map(Object.entries(jsonUrls).map(([path, json]) => {
  const id = Number(/^\.\/(\d+)-board-rack-json\.json$/.exec(path)?.[1]);
  const image = imageUrls[path.replace("-json.json", "-screenshot.jpg")];
  if (!Number.isInteger(id) || !image || (!developmentIds.has(id) && !holdoutIds.has(id) && !pendingIds.has(id))) {
    throw new Error(`Incomplete or unsplit screenshot pair: ${path}`);
  }
  return [id, { json, image }] as const;
}).sort((a, b) => a[0] - b[0]));
const wildcardUrl = new URL("./wildcards.json", import.meta.url).href;
const holdoutSources = [...sources].filter(([id]) => holdoutIds.has(id)).map(([id, source]) => ({ id, ...source }));

caseSelect.replaceChildren(...[...sources.keys()].map((id) => {
  const option = document.createElement("option");
  option.value = String(id);
  option.textContent = `${pendingIds.has(id) ? "Pending" : holdoutIds.has(id) ? "Holdout" : "Pair"} ${id}`;
  return option;
}));

function boardBounds() {
  const [left, top, width, height] = bounds.map((input) => Number(input.value));
  return { left, top, width, height, cellWidth: width / 15, cellHeight: height / 15 };
}

function coordinateParts(value: string): { col: number; row: number } | null {
  const match = value.trim().toUpperCase().match(/^([A-O])(1[0-5]|[1-9])$/);
  if (!match) return null;
  return { col: match[1].charCodeAt(0) - 65, row: Number(match[2]) - 1 };
}

function draw() {
  if (!active) return;
  const context = overlay.getContext("2d");
  const cropContext = crop.getContext("2d");
  if (!context || !cropContext) return;
  overlay.width = active.image.naturalWidth;
  overlay.height = active.image.naturalHeight;
  context.drawImage(active.image, 0, 0);
  const box = boardBounds();
  if ([box.left, box.top, box.width, box.height].some((number) => !Number.isFinite(number)) || box.width <= 0 || box.height <= 0) return;
  context.strokeStyle = "rgba(0, 73, 255, .75)";
  context.lineWidth = 1;
  for (let index = 0; index <= 15; index++) {
    context.beginPath();
    context.moveTo(box.left + index * box.cellWidth, box.top);
    context.lineTo(box.left + index * box.cellWidth, box.top + box.height);
    context.moveTo(box.left, box.top + index * box.cellHeight);
    context.lineTo(box.left + box.width, box.top + index * box.cellHeight);
    context.stroke();
  }
  context.strokeStyle = "#0c934c";
  context.lineWidth = 2;
  for (const slot of detectedRack) context.strokeRect(slot.left, slot.top, slot.width, slot.height);
  for (const difference of lastEvaluation?.differences ?? []) {
    const square = coordinateParts(difference.location);
    if (!square) continue;
    context.fillStyle = "rgba(235, 40, 40, .38)";
    context.fillRect(box.left + square.col * box.cellWidth, box.top + square.row * box.cellHeight, box.cellWidth, box.cellHeight);
  }
  context.strokeStyle = "#e47716";
  context.lineWidth = 3;
  for (const difference of occupancyDifferences) {
    const square = coordinateParts(difference.coordinate);
    if (!square) continue;
    context.strokeRect(box.left + square.col * box.cellWidth, box.top + square.row * box.cellHeight, box.cellWidth, box.cellHeight);
  }
  const selected = coordinateParts(coordinateInput.value);
  cropContext.clearRect(0, 0, crop.width, crop.height);
  if (!selected) {
    cellLabel.textContent = "Enter a coordinate from A1 to O15.";
    return;
  }
  const x = box.left + selected.col * box.cellWidth;
  const y = box.top + selected.row * box.cellHeight;
  context.strokeStyle = "#f2d326";
  context.lineWidth = 3;
  context.strokeRect(x, y, box.cellWidth, box.cellHeight);
  cropContext.imageSmoothingEnabled = false;
  cropContext.drawImage(active.image, x, y, box.cellWidth, box.cellHeight, 0, 0, crop.width, crop.height);
  const coordinate = coordinateInput.value.trim().toUpperCase();
  const rawCell = active.expected.board[coordinate];
  const expectedLetter = typeof rawCell === "string" ? rawCell : rawCell && "letter" in rawCell ? rawCell.letter : "empty";
  const occupancy = occupancyCells.find((cell) => cell.coordinate === coordinate);
  cellLabel.textContent = `${coordinate}: ${expectedLetter}${active.wildcards.includes(coordinate) ? " (assigned blank, 0 points)" : ""}${occupancy ? `; detected ${occupancy.state} (${(occupancy.tileFraction * 100).toFixed(1)}% tile-colored pixels)` : ""}`;
}

function displayDifferences(differences: Difference[]) {
  issues.replaceChildren();
  for (const difference of differences) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${difference.location}: ${difference.kind}; expected ${difference.expected}, got ${difference.actual}`;
    button.addEventListener("click", () => {
      if (coordinateParts(difference.location)) coordinateInput.value = difference.location;
      draw();
    });
    item.append(button);
    issues.append(item);
  }
}

function compare() {
  if (!active) return;
  try {
    const duplicates = duplicateBoardKeys(candidateInput.value);
    if (duplicates.length) throw new Error(`Duplicate board keys: ${duplicates.join(", ")}`);
    const candidate = parsePosition(JSON.parse(candidateInput.value), true);
    lastEvaluation = evaluatePosition(active.expected, active.wildcards, candidate);
    const result = lastEvaluation;
    report.textContent = `Board: ${result.exactBoard ? "exact" : "different"}\nRack: ${result.exactRack ? "exact" : "different"}\nExpected occupied cells: ${result.occupiedExpected}\nCandidate occupied cells: ${result.occupiedCandidate}\nCorrect auto-read tiles: ${result.autoReadTiles}\nDifferences: ${result.differences.length}`;
    displayDifferences(result.differences);
  } catch (error) {
    lastEvaluation = null;
    report.textContent = error instanceof Error ? error.message : "Invalid candidate JSON.";
    issues.replaceChildren();
  }
  draw();
}

async function loadCase() {
  const id = Number(caseSelect.value);
  const source = sources.get(id);
  if (!source) throw new Error(`Unknown pair ${id}.`);
  report.textContent = `Loading pair ${id}…`;
  const [rawExpected, rawWildcards] = await Promise.all([
    fetch(source.json).then((response) => response.json() as Promise<unknown>),
    fetch(wildcardUrl).then((response) => response.json() as Promise<unknown>),
  ]);
  const expected = parsePosition(rawExpected);
  const wildcards = parseWildcardCoordinates(rawWildcards, id, expected.board);
  const image = new Image();
  image.src = source.image;
  await image.decode();
  active = { id, expected, wildcards, image };
  candidateInput.value = JSON.stringify(referenceCandidate(expected, wildcards), null, 2);
  detectGeometry();
  compare();
}

function detectGeometry() {
  if (!active) return;
  try {
    const started = performance.now();
    const pixels = pixelsFromImage(active.image);
    const geometry = locateBoardAndRack(pixels);
    occupancyCells = detectOccupancy(pixels, geometry);
    occupancyDifferences = compareOccupancy(occupancyCells, active.expected.board);
    const scaleX = active.image.naturalWidth / pixels.width;
    const scaleY = active.image.naturalHeight / pixels.height;
    const board = geometry.board;
    [board.left * scaleX, board.top * scaleY, board.width * scaleX, board.height * scaleY]
      .forEach((value, index) => { bounds[index].value = value.toFixed(2); });
    detectedRack = geometry.rackSlots.map((slot) => ({
      left: slot.left * scaleX,
      top: slot.top * scaleY,
      width: slot.width * scaleX,
      height: slot.height * scaleY,
    }));
    geometryStatus.textContent = `Found 15 × 15 board and 7 rack slots in ${(performance.now() - started).toFixed(1)} ms.`;
    occupancyStatus.textContent = `${occupancyCells.filter((cell) => cell.state === "occupied").length} occupied; ${occupancyCells.filter((cell) => cell.state === "uncertain").length} uncertain; ${occupancyDifferences.length} errors against reference.`;
    draw();
  } catch (error) {
    detectedRack = [];
    occupancyCells = [];
    occupancyDifferences = [];
    geometryStatus.textContent = error instanceof Error ? error.message : "Geometry detection failed.";
    occupancyStatus.textContent = "Occupancy unavailable until geometry succeeds.";
    draw();
  }
}

async function checkAllGeometry() {
  const lines: string[] = [];
  const occupancyLines: string[] = [];
  for (const [id, source] of sources) {
    if (pendingIds.has(id)) continue;
    const image = new Image();
    image.src = source.image;
    try {
      await image.decode();
      const started = performance.now();
      const pixels = pixelsFromImage(image);
      const result = locateBoardAndRack(pixels);
      lines.push(`Pair ${id}: board (${result.board.left.toFixed(1)}, ${result.board.top.toFixed(1)}) ${result.board.width.toFixed(1)} × ${result.board.height.toFixed(1)}; ${result.rackSlots.length} rack slots; ${(performance.now() - started).toFixed(1)} ms`);
      const expected = parsePosition(await fetch(source.json).then((response) => response.json() as Promise<unknown>));
      const occupancyStarted = performance.now();
      const cells = detectOccupancy(pixels, result);
      const differences = compareOccupancy(cells, expected.board);
      occupancyLines.push(`Pair ${id}: ${cells.filter((cell) => cell.state === "occupied").length} occupied, ${cells.filter((cell) => cell.state === "uncertain").length} uncertain, ${differences.length} errors; ${(performance.now() - occupancyStarted).toFixed(1)} ms`);
    } catch (error) {
      lines.push(`Pair ${id}: ${error instanceof Error ? error.message : "detection failed"}`);
      occupancyLines.push(`Pair ${id}: unavailable`);
    }
  }
  geometryBatch.textContent = lines.join("\n");
  occupancyBatch.textContent = occupancyLines.join("\n");
}

const templateSources: Record<string, [number, string]> = {
  A: [2, "D11"], B: [2, "G6"], C: [2, "D12"], D: [2, "F8"], E: [1, "E10"],
  F: [5, "L6"], G: [2, "H8"], H: [4, "G11"], I: [4, "C3"], J: [8, "H5"], K: [2, "G4"],
  L: [2, "E9"], M: [5, "I7"], N: [1, "H9"], O: [2, "F6"], P: [1, "I10"],
  Q: [3, "B13"], R: [2, "D10"], S: [5, "L13"], T: [4, "C7"], U: [1, "H5"],
  V: [2, "D8"], W: [9, "E12"], X: [1, "F10"], Y: [9, "L4"], Z: [2, "C9"],
};

async function checkLetters() {
  letterBatch.textContent = "Reading development fixtures…";
  const cases = await Promise.all([...sources].filter(([id]) => developmentIds.has(id)).map(async ([id, source]) => {
    const image = new Image();
    image.src = source.image;
    const [rawExpected] = await Promise.all([
      fetch(source.json).then((response) => response.json() as Promise<unknown>), image.decode(),
    ]);
    const expected = parsePosition(rawExpected);
    const pixels = pixelsFromImage(image);
    const geometry = locateBoardAndRack(pixels);
    const samples = Object.entries(expected.board).map(([coordinate, value]) => ({
      coordinate,
      letter: typeof value === "string" ? value : "letter" in value ? value.letter : "?",
      mask: extractBoardGlyph(pixels, geometry, coordinate),
    }));
    return { id, samples };
  }));
  const exemplars: GlyphTemplate[] = Object.entries(templateSources).map(([letter, [id, coordinate]]) => {
    const sample = cases.find((item) => item.id === id)?.samples.find((item) => item.coordinate === coordinate);
    if (!sample || sample.letter !== letter) throw new Error(`Missing ${letter} template source.`);
    return { letter, mask: sample.mask };
  });
  let includedCorrect = 0;
  let includedWrong = 0;
  let includedUnknown = 0;
  let heldCorrect = 0;
  let heldWrong = 0;
  let heldUnknown = 0;
  let gameCorrect = 0;
  let gameWrong = 0;
  let gameUnknown = 0;
  const unknowns: string[] = [];
  const errors: string[] = [];
  for (const testCase of cases) {
    const training = cases.filter((item) => item.id !== testCase.id)
      .flatMap((item) => item.samples.map(({ letter, mask }) => ({ letter, mask })));
    const gameGroup = (id: number) => (id >= 2 && id <= 4) || id === 17 || id === 23 ? 2 : id === 18 ? 5 : id;
    const otherGames = cases.filter((item) => gameGroup(item.id) !== gameGroup(testCase.id))
      .flatMap((item) => item.samples.map(({ letter, mask }) => ({ letter, mask })));
    const otherGameLetters = new Set(otherGames.map((item) => item.letter));
    for (const sample of testCase.samples) {
      const included = matchBoardGlyph(sample.mask, exemplars);
      if (included.letter === null) { includedUnknown++; unknowns.push(`Template set: pair ${testCase.id} ${sample.coordinate} ${sample.letter} → unknown`); }
      else if (included.letter === sample.letter) includedCorrect++;
      else includedWrong++;
      const held = matchBoardGlyph(sample.mask, training);
      if (held.letter === null) { heldUnknown++; unknowns.push(`Image holdout: pair ${testCase.id} ${sample.coordinate} ${sample.letter} → unknown`); }
      else if (held.letter === sample.letter) heldCorrect++;
      else { heldWrong++; errors.push(`Pair ${testCase.id} ${sample.coordinate}: ${sample.letter} → ${held.letter} (${held.distance.toFixed(3)}, margin ${held.margin.toFixed(3)})`); }
      const game = matchBoardGlyph(sample.mask, otherGames);
      if (game.letter === null) {
        gameUnknown++;
        unknowns.push(`Game holdout: pair ${testCase.id} ${sample.coordinate} ${sample.letter} → unknown${otherGameLetters.has(sample.letter) ? "" : " (letter absent from training)"}`);
      }
      else if (game.letter === sample.letter) gameCorrect++;
      else { gameWrong++; errors.push(`Game holdout pair ${testCase.id} ${sample.coordinate}: ${sample.letter} → ${game.letter} (${game.distance.toFixed(3)}, margin ${game.margin.toFixed(3)})`); }
    }
  }
  const holdoutResults: string[] = [];
  for (const holdoutSource of holdoutSources) {
    try {
      const holdoutImage = new Image();
      holdoutImage.src = holdoutSource.image;
      const [rawHoldout] = await Promise.all([
        fetch(holdoutSource.json).then((response) => response.json() as Promise<unknown>),
        holdoutImage.decode(),
      ]);
      const holdoutExpected = parsePosition(rawHoldout);
      const holdoutPixels = pixelsFromImage(holdoutImage);
      const holdoutGeometry = locateBoardAndRack(holdoutPixels);
      const holdoutCells = detectOccupancy(holdoutPixels, holdoutGeometry);
      const holdoutOccupancyErrors = compareOccupancy(holdoutCells, holdoutExpected.board);
      let holdoutCorrect = 0;
      let holdoutWrong = 0;
      let holdoutUnknown = 0;
      const holdoutDetails: string[] = [];
      for (const [coordinate, value] of Object.entries(holdoutExpected.board)) {
        const expectedLetter = typeof value === "string" ? value : "letter" in value ? value.letter : "?";
        const match = matchBoardGlyph(extractBoardGlyph(holdoutPixels, holdoutGeometry, coordinate), exemplars);
        if (match.letter === null) { holdoutUnknown++; holdoutDetails.push(`${coordinate} ${expectedLetter} → unknown (nearest ${match.best}, distance ${match.distance.toFixed(3)}, margin ${match.margin.toFixed(3)})`); }
        else if (match.letter === expectedLetter) holdoutCorrect++;
        else { holdoutWrong++; holdoutDetails.push(`${coordinate} ${expectedLetter} → ${match.letter} (distance ${match.distance.toFixed(3)}, margin ${match.margin.toFixed(3)})`); }
      }
      holdoutResults.push(`Holdout ${holdoutSource.id}: ${holdoutCells.filter((cell) => cell.state === "occupied").length} occupied, ${holdoutOccupancyErrors.length} occupancy errors; letters ${holdoutCorrect} correct, ${holdoutWrong} wrong, ${holdoutUnknown} unknown`);
      holdoutResults.push(...holdoutOccupancyErrors.map((item) => `  occupancy ${item.coordinate}: expected ${item.expected}, got ${item.actual}`));
      holdoutResults.push(...holdoutDetails.map((item) => `  ${item}`));
    } catch (error) {
      holdoutResults.push(`Holdout ${holdoutSource.id}: ${error instanceof Error ? error.message : "scan failed"}`);
    }
  }
  const sampleCount = cases.reduce((count, item) => count + item.samples.length, 0);
  letterBatch.textContent = `${exemplars.length} exemplar letters, ${sampleCount} labeled development tiles\nTemplates include development tiles: ${includedCorrect} correct, ${includedWrong} wrong, ${includedUnknown} unknown\nLeave one screenshot out: ${heldCorrect} correct, ${heldWrong} wrong, ${heldUnknown} unknown\nLeave one game out (pairs 2–4, 17 and 23 together, pair 18 with 5): ${gameCorrect} correct, ${gameWrong} wrong, ${gameUnknown} unknown\n${holdoutResults.join("\n")}\n${[...unknowns, ...errors].join("\n")}`;
}

caseSelect.addEventListener("change", () => { loadCase().catch(showError); });
coordinateInput.addEventListener("input", draw);
for (const input of bounds) input.addEventListener("input", () => {
  geometryStatus.textContent = "Board rectangle adjusted manually; press Detect to restore the measured result.";
  occupancyStatus.textContent = "Press Detect to rerun occupancy with measured geometry.";
  occupancyCells = [];
  occupancyDifferences = [];
  draw();
});
element<HTMLButtonElement>("detect").addEventListener("click", detectGeometry);
element<HTMLButtonElement>("detect-all").addEventListener("click", () => { checkAllGeometry().catch(showError); });
element<HTMLButtonElement>("check-letters").addEventListener("click", () => { checkLetters().catch(showError); });
element<HTMLButtonElement>("compare").addEventListener("click", compare);
element<HTMLButtonElement>("reset").addEventListener("click", () => {
  if (!active) return;
  candidateInput.value = JSON.stringify(referenceCandidate(active.expected, active.wildcards), null, 2);
  compare();
});

function showError(error: unknown) {
  report.textContent = error instanceof Error ? error.message : "Unable to load fixture.";
}

loadCase().catch(showError);
