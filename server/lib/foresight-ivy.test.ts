import { expect, it } from "vitest";
import fixture from "../gameplay-references/single-turn/foresight-incidents/foresight-defensive-ivy-live-hooks.json";
import { analyzeBoard } from "./analyze";
import { createDictionary, loadDictionary } from "./dictionary";
import { quickPlacements, searchForesightScenariosProgressively } from "./foresight-search";
import { standardTileDistribution } from "../../shared/tiles";
import { searchDefensiveForesight } from "./foresight-defensive-search";

const board = Object.entries(fixture.occupied_tiles).map(([coord, letter]) => ({
  row: Number(coord.slice(1)) - 1,
  col: coord.charCodeAt(0) - 65,
  letter,
}));
const dictionary = loadDictionary("CSW2024");
const rack = fixture.rack;
const candidates = analyzeBoard(board, rack, dictionary, { mode: "summary" }).suggestions;

function check(word: string, bag = ["S", "T", "J"]) {
  const pendingMove = candidates.find((move) => move.word === word)!;
  return searchDefensiveForesight(
    { board, rack, candidates, pendingMove, dictionary: "CSW2024", bag },
    dictionary,
  ).candidateGroups!;
}

it("pins TRY ahead of higher scoring alternatives", () => {
  expect(candidates[5].word).toBe("TRY");
  expect(check("TRY")[0].currentMove).toEqual(candidates[5]);
});

it("retains the two M1 hooks and rules out MOUTHS on occupied M4", () => {
  const warnings = check("IVY")[0].warnings;
  const hooks = warnings.filter((w) => w.affectedCoordinates?.includes("M1"));
  expect(hooks.flatMap((w) => w.possibleReplies)).toEqual(expect.arrayContaining(["JIVY", "TIVY"]));
  expect(warnings.flatMap((w) => w.possibleReplies)).not.toContain("MOUTHS");
});

it("considers an unseen blank for either prefix even without natural tiles", () => {
  const hooks = check("IVY", ["?"])[0].warnings;
  expect(hooks.flatMap((w) => w.possibleReplies)).toEqual(expect.arrayContaining(["TIVY", "JIVY"]));
});

it("uses legal scores, deduplicates the selection and rejects a stale placement", () => {
  const selected = { ...candidates[5], score: 999 };
  const request = { board, rack, bag: [], dictionary: "CSW2024" as const, candidates: [selected, ...candidates] };
  const checked = quickPlacements(request, candidates);
  expect(checked).toHaveLength(5);
  expect(checked[0]).toBe(candidates[5]);
  expect(quickPlacements(request, candidates.slice(0, 5))).toEqual([]);
});

it("checks TRY first using kept tiles while preserving the real refill", async () => {
  const bag = Object.entries(standardTileDistribution).flatMap(([key, n]) => Array(n).fill(key));
  for (const letter of [...rack, ...board.map((t) => t.letter)]) bag.splice(bag.indexOf(letter), 1);
  const result = await searchForesightScenariosProgressively({
    board, rack, bag, dictionary: "CSW2024", scope: "quick", candidates: [candidates[5], ...candidates],
  }, dictionary, () => {});
  expect(result.candidateGroups?.[0].currentMove.word).toBe("TRY");
  const ivy = result.candidateGroups?.find((group) => group.currentMove.word === "IVY");
  expect(ivy?.branches.map((branch) => branch.futureMove?.word)).toContain("TIVY");
  expect(result.bestImmediateScore).toBe(34);
  expect(result.progress?.completedCurrentPlays).toBe(5);
  expect(result.scenarios.length).toBeGreaterThan(0);
  for (const scenario of result.scenarios) {
    expect(scenario.requiredDrawCount).toBe(0);
    expect(scenario.refillCount).toBe(scenario.currentMove.tiles.length);
  }
  expect(bag).toHaveLength(84);
});

it("lets Defense finish while expanded search is running", async () => {
  const small = createDictionary([
    "MOUTH", "MICKY", "ICKY", "MOUTHY", "IVY", "JIVY", "TIVY", "BY", "BYRL", "TRY",
    "BYE", "VLY", "VIRL", "IT", "BI", "LI", "TI", "RI", "BIT", "RIB", "LIT", "BLURT",
  ]);
  let concurrent = false;
  let done = false;
  const result = await searchForesightScenariosProgressively({
    board, rack, bag: ["J", "T"], dictionary: "CSW2024", scope: "expanded",
  }, small, (progress) => {
    if (!concurrent && progress.candidateGroups?.length) {
      setImmediate(() => {
        concurrent = !done && check("TRY")[0].currentMove.word === "TRY";
      });
    }
  });
  done = true;
  expect(concurrent).toBe(true);
  expect(result.progress?.completedCurrentPlays).toBeGreaterThan(5);
  expect(result.candidateGroups?.length).toBeGreaterThan(0);
  expect(result.candidateGroups?.every((group) => group.id.includes("|"))).toBe(true);
  expect(result.scenarios.every((s) => s.requiredDrawCount <= 1)).toBe(true);
});

it("stops after a disconnect before processing further placements", async () => {
  const controller = new AbortController();
  let updates = 0;
  await expect(searchForesightScenariosProgressively({
    board, rack, bag: ["J"], dictionary: "CSW2024", scope: "expanded",
  }, dictionary, () => {
    updates += 1;
    controller.abort();
  }, 0, controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  expect(updates).toBe(1);
});
