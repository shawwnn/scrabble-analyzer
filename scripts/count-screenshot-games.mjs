import { readFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

const read = name => JSON.parse(readFileSync(`screenshot-json/${name}.json`, "utf8"));

export function countScreenshotGames() {
  const { groups, untrackedRepeatedPairs } = read("game-groups");
  const splits = read("splits");
  const active = new Set([...splits.development, ...splits.holdout, ...splits.pending, ...(splits.release ?? [])]);
  const untracked = new Set(untrackedRepeatedPairs);
  const seen = new Set(), groupIds = new Set();
  for (const group of groups) {
    if (groupIds.has(group.id) || !group.pairs.includes(group.representative) || !active.has(group.representative)) {
      throw Error(`Invalid game group ${group.id}`);
    }
    groupIds.add(group.id);
    for (const id of group.pairs) {
      if (seen.has(id) || (!active.has(id) && !untracked.has(id)) || (active.has(id) && untracked.has(id))) {
        throw Error(`Invalid or repeated pair ${id}`);
      }
      seen.add(id);
    }
  }
  if ([...active, ...untracked].some(id => !seen.has(id))) throw Error("A pair has no game group.");
  for (const id of active) {
    for (const suffix of ["screenshot.jpg", "json.json"]) {
      if (!existsSync(`screenshot-json/${id}-board-rack-${suffix}`)) throw Error(`Missing pair ${id} ${suffix}`);
    }
  }
  const tested = new Set([...splits.development, ...splits.holdout]);
  const result = {
    activePairs: active.size,
    testedPairs: tested.size,
    pendingPairs: splits.pending.length,
    historicalGameGroups: groups.filter(g => g.pairs.some(id => tested.has(id))).length,
    pendingOnlyGameGroups: groups.filter(g => !g.pairs.some(id => tested.has(id)) && g.pairs.some(id => splits.pending.includes(id))).length,
    untrackedRepeatedPairs: untracked.size,
    independentReleaseGames: new Set(read("release-manifest").games.map(g => g.gameId)).size,
  };
  if (process.argv.includes("--results")) {
    const rows = read("ios-simulator-results-assisted").rows;
    const byId = new Map(rows.map(row => [row.id, row]));
    const testedGroups = groups.filter(g => g.pairs.some(id => tested.has(id)));
    if (testedGroups.some(g => !byId.has(g.representative))) throw Error("A game representative has no simulator result.");
    result.representativePositions = testedGroups.length;
    result.exactRepresentatives = testedGroups.filter(g => byId.get(g.representative).exact).length;
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(countScreenshotGames(), null, 2));
}
