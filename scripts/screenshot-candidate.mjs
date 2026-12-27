import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { scannerFingerprint } from "./screenshot-release-manifest.mjs";

const evidencePath = "screenshot-json/ios-simulator-results-assisted.json";
const candidatePath = "screenshot-json/scanner-candidate.json";
const sha256 = data => createHash("sha256").update(data).digest("hex");

export function evidenceDatasetFingerprint() {
  const hash = createHash("sha256");
  const splits = JSON.parse(readFileSync("screenshot-json/splits.json", "utf8"));
  const wildcards = JSON.parse(readFileSync("screenshot-json/wildcards.json", "utf8"));
  hash.update(JSON.stringify({ development: splits.development, holdout: splits.holdout })).update("\0");
  for (const id of [...splits.development, ...splits.holdout].sort((a, b) => a - b)) {
    hash.update(JSON.stringify(wildcards[id] ?? null)).update("\0");
    for (const suffix of ["screenshot.jpg", "json.json"]) {
      const path = `screenshot-json/${id}-board-rack-${suffix}`;
      hash.update(path).update("\0").update(readFileSync(path)).update("\0");
    }
  }
  return hash.digest("hex");
}

export function checkCandidate(record = false) {
  const bytes = readFileSync(evidencePath);
  const evidence = JSON.parse(bytes);
  const scannerSha256 = scannerFingerprint();
  const datasetSha256 = evidenceDatasetFingerprint();
  if (evidence.scannerSha256 !== scannerSha256 || evidence.datasetSha256 !== datasetSha256) {
    throw Error("Simulator evidence does not match the current scanner and dataset.");
  }
  const snapshot = {
    status: "frozen-for-independent-testing",
    scannerSha256,
    datasetSha256,
    evidencePath,
    evidenceSha256: sha256(bytes),
    releaseApproved: false,
  };
  if (record) writeFileSync(candidatePath, JSON.stringify(snapshot, null, 2) + "\n");
  else if (JSON.stringify(JSON.parse(readFileSync(candidatePath, "utf8"))) !== JSON.stringify(snapshot)) {
    throw Error("Candidate snapshot is stale. Re-run the simulator benchmark before recording a new candidate.");
  }
  return snapshot;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(checkCandidate(process.argv[2] === "--record"), null, 2));
}
