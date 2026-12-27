import { scanScreenshot } from "../../client/lib/screenshot-scanner/browser";
import { evaluatePosition, parsePosition } from "../../screenshot-json/evaluation";

const status = document.querySelector("#status")!;
const get = async (path: string) => {
  const response = await fetch(path);
  if (!response.ok) throw Error(`${path}: ${response.status}`);
  return response;
};
const splits = await (await get("/screenshot-json/splits.json")).json();
const blanks = await (await get("/screenshot-json/wildcards.json")).json();
const rows = [];
const query = new URLSearchParams(location.search);
const requested = query.get("ids")?.split(",").map(Number);
const ids: number[] = requested ?? [...splits.development, ...splits.holdout];
const run = query.get("run") ?? "default";
const report = async (row: object) => fetch("/__ios-check-result", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run, ...row }) });
for (const id of ids) {
  status.textContent = `Scanning ${id} (${rows.length}/${ids.length})`;
  await report({ starting: id });
  try {
    const blob = await (await get(`/screenshot-json/${id}-board-rack-screenshot.jpg`)).blob();
    const expected = parsePosition(await (await get(`/screenshot-json/${id}-board-rack-json.json`)).json());
    const result = await scanScreenshot(new File([blob], `${id}.jpg`, { type: "image/jpeg" }), new AbortController().signal);
    const board = Object.fromEntries(Object.entries(result.position.board).map(([key, letter]) => [key, result.position.wildcards[key] ? { letter, blank: true } : letter]));
    const comparison = evaluatePosition(expected, blanks[id] ?? [], { board, rack: result.position.rack });
    const flaggedLocations = [...new Set(result.flags.map(flag => flag.location))];
    const unflaggedDifferences = comparison.differences.filter(diff => {
      const location = diff.kind === "rack-letter" ? diff.location.replace("rack ", "rack-") : diff.location;
      return !flaggedLocations.includes(location);
    });
    const rackSuggestions = result.flags.filter(flag => flag.location.startsWith("rack-") && flag.alternatives)
      .map(flag => ({ location: flag.location, alternatives: flag.alternatives }));
    rows.push({ id, exact: comparison.exactBoard && comparison.exactRack, board: comparison.exactBoard, rack: comparison.exactRack, differences: comparison.differences, flags: result.flags.length, flaggedLocations, unflaggedDifferences, rackSuggestions, method: result.geometryMethod, diagnostics: result.diagnostics });
  } catch (error) { rows.push({ id, error: String(error) }); }
  await report(rows.at(-1)!);
}
status.textContent = JSON.stringify({ total: rows.length, exact: rows.filter(row => row.exact).length, userAgent: navigator.userAgent, rows }, null, 2);
await report({ done: true, userAgent: navigator.userAgent });
