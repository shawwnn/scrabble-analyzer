// Node 24, Python 3 and Pillow. Historical holdouts have already been exposed.
import { readFileSync } from "node:fs";
import { validateReleaseManifest } from "./screenshot-release-manifest.mjs";
import { readPixels } from "./generate-screenshot-templates.mjs";
import { scanPixels } from "../client/lib/screenshot-scanner/scan.ts";
import { scanHybrid } from "../client/lib/screenshot-scanner/scan-hybrid.ts";
import { locateBoardWithOpenCv } from "../client/lib/screenshot-scanner/opencv-geometry.ts";
import { evaluatePosition, parsePosition, parseWildcardCoordinates } from "../screenshot-json/evaluation.ts";
const split = process.argv[2] ?? "development";
const method = process.argv[3] ?? "native";
if (!["development", "holdout", "release"].includes(split)) throw Error("Choose development, holdout or release.");
if (!["native", "opencv", "hybrid"].includes(method)) throw Error("Choose native, opencv or hybrid.");
if (split === "release" && method !== "hybrid") throw Error("The release check evaluates the production hybrid method only.");
const release = split === "release" ? validateReleaseManifest() : null;
const ids = release?.ids ?? JSON.parse(readFileSync("screenshot-json/splits.json", "utf8"))[split];
const blanks = JSON.parse(readFileSync("screenshot-json/wildcards.json", "utf8"));
let exact = 0, unflagged = 0, unflaggedWrong = 0, failed = 0, boardExact = 0, rackExact = 0;
let nativeCount = 0, markerCount = 0, opencvCount = 0;
const times = [];
for (const id of ids) {
  try {
    const expected = parsePosition(JSON.parse(readFileSync(`screenshot-json/${id}-board-rack-json.json`, "utf8")));
    const wildcards = parseWildcardCoordinates(blanks, id, expected.board);
    const image = readPixels(`screenshot-json/${id}-board-rack-screenshot.jpg`);
    const started = performance.now();
    const result = method === "hybrid" ? await scanHybrid(image)
      : method === "opencv" ? { ...scanPixels(image, await locateBoardWithOpenCv(image)), geometryMethod: "opencv" }
      : { ...scanPixels(image), geometryMethod: "native" };
    const elapsed = performance.now() - started;
    const candidate = { board: Object.fromEntries(Object.entries(result.position.board).map(([key, letter]) => [key, result.position.wildcards[key] ? { letter, blank: true } : letter])), rack: result.position.rack };
    const evaluation = evaluatePosition(expected, wildcards, candidate);
    const correct = evaluation.exactBoard && evaluation.exactRack;
    if (correct) exact++;
    if (evaluation.exactBoard) boardExact++;
    if (evaluation.exactRack) rackExact++;
    if (!result.flags.length) { unflagged++; if (!correct) unflaggedWrong++; }
    if (result.geometryMethod === "opencv") opencvCount++;
    else if (result.geometryMethod === "markers") markerCount++;
    else nativeCount++;
    times.push(elapsed);
    console.log(`Pair ${id}: ${result.geometryMethod} board=${evaluation.exactBoard} rack=${evaluation.exactRack} flags=${result.flags.length} differences=${evaluation.differences.length} ms=${elapsed.toFixed(0)}`);
  } catch (error) { failed++; console.log(`Pair ${id}: failed: ${error.message}`); }
}
const accuracyGatePassed = release ? exact === ids.length && unflaggedWrong === 0 && failed === 0 : undefined;
console.log(JSON.stringify({ split, method, total: ids.length, exact, boardExact, rackExact, unflagged, unflaggedWrong, failed, nativeCount, markerCount, opencvCount, maxMs: Math.max(0, ...times).toFixed(0), ...(release ? { independentGames: release.games, accuracyGatePassed } : {}) }, null, 2));
if (release && !accuracyGatePassed) process.exitCode = 1;
