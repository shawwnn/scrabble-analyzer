import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { duplicateBoardKeys, evaluatePosition, parsePosition } from "./evaluation.ts";
import { loadFixtures } from "./fixtures.ts";

const fixtures = loadFixtures();
const boardLabels = fixtures.reduce((sum, fixture) => sum + Object.keys(fixture.expected.board).length, 0);
const rackLabels = fixtures.reduce((sum, fixture) => sum + fixture.expected.rack.length, 0);
const blankLabels = fixtures.reduce((sum, fixture) => sum + fixture.wildcardCoordinates.length, 0);

console.log(`Validated ${fixtures.length} screenshot/JSON pairs: ${boardLabels} board tiles, ${rackLabels} rack tiles, ${blankLabels} assigned-blank observations.`);

const candidateDirectory = process.argv[2];
if (candidateDirectory) {
  let exact = 0;
  for (const fixture of fixtures) {
    const candidatePath = join(resolve(candidateDirectory), `${fixture.id}-board-rack-json.json`);
    const source = readFileSync(candidatePath, "utf8");
    const duplicates = duplicateBoardKeys(source);
    if (duplicates.length) throw new Error(`Duplicate board keys in ${candidatePath}: ${duplicates.join(", ")}`);
    const candidate = parsePosition(JSON.parse(source), true);
    const evaluation = evaluatePosition(fixture.expected, fixture.wildcardCoordinates, candidate);
    if (evaluation.exactBoard && evaluation.exactRack) exact++;
    console.log(`Pair ${fixture.id}: board ${evaluation.exactBoard ? "exact" : "different"}; rack ${evaluation.exactRack ? "exact" : "different"}; ${evaluation.differences.length} differences.`);
    for (const difference of evaluation.differences) {
      console.log(`  ${difference.location}: ${difference.kind}; expected ${difference.expected}; actual ${difference.actual}`);
    }
  }
  console.log(`Exact board and rack: ${exact}/${fixtures.length}.`);
  if (exact !== fixtures.length) process.exitCode = 1;
} else {
  console.log("Pass a predictions directory to compare candidate JSON files. The reference labels alone do not measure recognition accuracy.");
}
