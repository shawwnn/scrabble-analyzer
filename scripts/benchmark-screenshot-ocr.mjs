// Optional Plan B2 experiment. Install tesseract.js@6 and
// @tesseract.js-data/eng@1 in OCR_MODULE_ROOT. No browser downloads are used.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { deflateSync } from "node:zlib";
import { readPixels } from "./generate-screenshot-templates.mjs";
import { locateBoardAndRack } from "../client/lib/screenshot-scanner/geometry.ts";
import { extractBoardGlyph } from "../client/lib/screenshot-scanner/glyph.ts";
import { extractRackGlyph } from "../client/lib/screenshot-scanner/rack.ts";
import { locateBoardWithOpenCv } from "../client/lib/screenshot-scanner/opencv-geometry.ts";

const root = resolve(process.env.OCR_MODULE_ROOT ?? ".");
const require = createRequire(join(root, "package.json"));
const { createWorker, PSM } = require("tesseract.js");
const langPath = join(root, "node_modules/@tesseract.js-data/eng/4.0.0_best_int");
const split = process.argv[2] ?? "development";
if (!["development", "holdout"].includes(split)) throw Error("Choose development or holdout.");

// Encode an enlarged, tightly cropped glyph as a grayscale PNG.
function png(mask) {
  const side = 20, xs = [], ys = [];
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (mask[y * side + x]) { xs.push(x); ys.push(y); }
  const outSide = 128, raw = Buffer.alloc((outSide + 1) * outSide, 255);
  for (let y = 0; y < outSide; y++) raw[y * (outSide + 1)] = 0;
  if (xs.length) {
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const scale = 90 / Math.max(x1 - x0 + 1, y1 - y0 + 1);
    const left = (outSide - (x1 - x0 + 1) * scale) / 2, top = (outSide - (y1 - y0 + 1) * scale) / 2;
    for (let y = 0; y < outSide; y++) for (let x = 0; x < outSide; x++) {
      const sx = Math.floor((x - left) / scale + x0), sy = Math.floor((y - top) / scale + y0);
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1 && mask[sy * side + sx]) raw[y * (outSide + 1) + 1 + x] = 0;
    }
  }
  function chunk(type, data) {
    const tag = Buffer.from(type), bytes = Buffer.concat([tag, data]);
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    const size = Buffer.alloc(4), sum = Buffer.alloc(4);
    size.writeUInt32BE(data.length); sum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([size, bytes, sum]);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(outSide, 0); header.writeUInt32BE(outSide, 4); header[8] = 8;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const ids = JSON.parse(readFileSync("screenshot-json/splits.json", "utf8"))[split];
const start = performance.now();
const worker = await createWorker("eng", 1, { langPath, cacheMethod: "none" }, { load_system_dawg: "0", load_freq_dawg: "0" });
const startupMs = performance.now() - start;
await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_CHAR, tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" });
const counts = { board: { total: 0, correct: 0, accepted: 0, wrongAccepted: 0 }, rack: { total: 0, correct: 0, accepted: 0, wrongAccepted: 0 } };
let exact = 0, failed = 0;
try {
  for (const id of ids) {
    const image = readPixels(`screenshot-json/${id}-board-rack-screenshot.jpg`);
    const label = JSON.parse(readFileSync(`screenshot-json/${id}-board-rack-json.json`, "utf8"));
    let geometry;
    try { geometry = locateBoardAndRack(image); }
    catch { try { geometry = await locateBoardWithOpenCv(image); } catch { failed++; continue; } }
    let correct = true;
    const samples = [
      ...Object.entries(label.board).map(([coord, expected]) => ({ kind: "board", expected: expected.toUpperCase(), mask: extractBoardGlyph(image, geometry, coord) })),
      ...[...label.rack].map((expected, i) => ({ kind: "rack", expected, mask: extractRackGlyph(image, geometry.rackSlots[i]) })),
    ];
    for (const sample of samples) {
      if (sample.expected === "?") continue;
      const { data } = await worker.recognize(png(sample.mask));
      const letter = data.text.trim().toUpperCase();
      const match = letter === sample.expected;
      const accepted = /^[A-Z]$/.test(letter) && data.confidence >= 80;
      const c = counts[sample.kind];
      c.total++; if (match) c.correct++; if (accepted) c.accepted++; if (accepted && !match) c.wrongAccepted++;
      if (!match) correct = false;
    }
    if (correct) exact++;
    console.log(`Pair ${id}: glyphs exact=${correct}`);
  }
} finally { await worker.terminate(); }
console.log(JSON.stringify({ split, total: ids.length, glyphExactPositions: exact, failed, counts, startupMs: Math.round(startupMs), totalMs: Math.round(performance.now() - start), note: "Blank status and occupancy use labels, not OCR; this is a glyph-only experiment." }, null, 2));
