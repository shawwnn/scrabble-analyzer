import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

export function scannerFingerprint() {
  const directory = "client/lib/screenshot-scanner";
  const files = readdirSync(directory).filter(name => /\.(ts|json)$/.test(name)).map(name => join(directory, name));
  files.push("screenshot-json/evaluation.ts", "scripts/benchmark-screenshot-scanner.mjs", "scripts/screenshot-release-manifest.mjs", "vite.config.ts");
  const hash = createHash("sha256");
  for (const file of files.sort()) hash.update(relative(".", file)).update("\0").update(readFileSync(file)).update("\0");
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  hash.update(JSON.stringify({ opencv: pkg.dependencies["@techstark/opencv-js"] }));
  return hash.digest("hex");
}

export function datasetFingerprint() {
  const ids = JSON.parse(readFileSync("screenshot-json/splits.json", "utf8")).release ?? [];
  const manifest = JSON.parse(readFileSync("screenshot-json/release-manifest.json", "utf8"));
  if (!Array.isArray(ids) || !ids.length) throw Error("No independent release pairs are registered.");
  const wildcards = JSON.parse(readFileSync("screenshot-json/wildcards.json", "utf8"));
  const hash = createHash("sha256");
  for (const id of [...ids].sort((a, b) => a - b)) {
    if (!Number.isInteger(id) || id < 1) throw Error("Invalid release pair ID.");
    for (const suffix of ["screenshot.jpg", "json.json"]) {
      hash.update(readFileSync(`screenshot-json/${id}-board-rack-${suffix}`)).update("\0");
    }
    hash.update(JSON.stringify(wildcards[String(id)] ?? null)).update("\0");
  }
  hash.update(JSON.stringify(manifest.games));
  return hash.digest("hex");
}

export function validateReleaseManifest() {
  const splits = JSON.parse(readFileSync("screenshot-json/splits.json", "utf8"));
  const manifest = JSON.parse(readFileSync("screenshot-json/release-manifest.json", "utf8"));
  const ids = splits.release ?? [];
  if (!Array.isArray(ids) || !Array.isArray(manifest.games)) throw Error("Invalid release manifest.");
  if (ids.length === 0) throw Error("No independent release pairs are registered.");
  if (new Set(ids).size !== ids.length || ids.some(id => !Number.isInteger(id) || id < 1)) throw Error("Release pair IDs must be unique positive integers.");
  const previous = new Set([...(splits.development ?? []), ...(splits.holdout ?? []), ...(splits.pending ?? [])]);
  const groups = JSON.parse(readFileSync("screenshot-json/game-groups.json", "utf8"));
  for (const id of groups.untrackedRepeatedPairs) previous.add(id);
  if (ids.some(id => previous.has(id))) throw Error("Release pairs must be separate from development, historical and pending pairs.");
  const entries = manifest.games;
  if (entries.length !== ids.length || new Set(entries.map(entry => entry.pairId)).size !== ids.length ||
    entries.some(entry => !ids.includes(entry.pairId) || typeof entry.gameId !== "string" || !entry.gameId.trim() ||
      entry.verified !== true || entry.untouched !== true || typeof entry.provenance !== "string" || !entry.provenance.trim())) {
    throw Error("Each release pair needs a game ID, verification, untouched attestation and provenance.");
  }
  const games = new Set(entries.map(entry => entry.gameId.trim())).size;
  if (games < 10) throw Error("The release set needs at least 10 independent games.");
  if (manifest.scannerSha256 !== scannerFingerprint()) throw Error("The scanner fingerprint does not match the frozen manifest.");
  if (manifest.datasetSha256 !== datasetFingerprint()) throw Error("The release dataset fingerprint does not match the frozen manifest.");
  return { ids, games };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(process.argv[2] === "--dataset-fingerprint" ? datasetFingerprint() : scannerFingerprint());
}
