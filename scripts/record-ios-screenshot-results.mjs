import { readFileSync, writeFileSync } from "node:fs";
import { scannerFingerprint } from "./screenshot-release-manifest.mjs";
import { evidenceDatasetFingerprint } from "./screenshot-candidate.mjs";

// Run the simulator benchmark twice against the unchanged checkout before recording.
const [logPath, ...runs] = process.argv.slice(2);
if (!logPath || runs.length !== 2 || new Set(runs).size !== 2) {
  throw Error("Usage: node scripts/record-ios-screenshot-results.mjs <log.jsonl> <run1> <run2>");
}
const read = path => JSON.parse(readFileSync(path, "utf8"));
const splits = read("screenshot-json/splits.json");
const ids = [...splits.development, ...splits.holdout];
const events = readFileSync(logPath, "utf8").trim().split("\n").map(JSON.parse);
const results = runs.map(run => {
  const eventsForRun = events.filter(e => e.run === run);
  const rows = eventsForRun.filter(e => e.id !== undefined).map(({ run: _, ...row }) => row);
  if (!eventsForRun.some(e => e.done) || rows.length !== ids.length ||
      ids.some(id => rows.filter(row => row.id === id).length !== 1) ||
      rows.some(row => row.error || !row.diagnostics)) throw Error(`Incomplete run ${run}`);
  const times = rows.map(row => row.diagnostics.totalMs).sort((a, b) => a - b);
  const percentile = p => times[Math.max(0, Math.ceil(p * times.length) - 1)];
  const summary = {
    total: rows.length, completed: rows.length,
    exact: rows.filter(r => r.exact).length, boardExact: rows.filter(r => r.board).length,
    rackExact: rows.filter(r => r.rack).length,
    unflaggedDifferences: rows.reduce((n, r) => n + r.unflaggedDifferences.length, 0),
    medianMs: percentile(0.5), p95Ms: percentile(0.95), maxMs: times.at(-1),
  };
  const correctionChecks = rows.filter(r => !r.exact).map(r => ({
    id: r.id, differences: r.differences,
    choices: r.rackSuggestions,
    correctChoiceAvailable: r.differences.every(d => d.kind === "rack-letter" &&
      r.rackSuggestions.some(s => s.location === d.location.replace("rack ", "rack-") && s.alternatives.includes(d.expected))),
  }));
  return { run, rows, summary, correctionChecks };
});
const comparable = rows => rows.map(({ diagnostics, ...row }) => row);
const consistent = JSON.stringify(comparable(results[0].rows)) === JSON.stringify(comparable(results[1].rows));
const report = {
  date: new Date().toISOString().slice(0, 10), device: "iPhone 17 Pro Simulator", ios: "26.3", browser: "Safari",
  scannerSha256: scannerFingerprint(), datasetSha256: evidenceDatasetFingerprint(),
  consistent, summary: results[1].summary,
  iterations: results.map(({ rows, ...iteration }) => iteration), rows: results[1].rows,
};
writeFileSync("screenshot-json/ios-simulator-results-assisted.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ consistent, summaries: report.iterations.map(i => i.summary) }, null, 2));
