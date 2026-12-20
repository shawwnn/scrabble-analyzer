import { expect, it } from "vitest";
import fixture from "../gameplay-references/single-turn/foresight-incidents/foresight-defensive-ivy-live-hooks.json";
import { analyzeBoard } from "./analyze";
import { loadDictionary } from "./dictionary";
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

import { quickPlacements } from "./foresight-search";

it("uses legal scores, deduplicates the selection and rejects a stale placement", () => {
  const selected = { ...candidates[5], score: 999 };
  const request = { board, rack, bag: [], dictionary: "CSW2024" as const, candidates: [selected, ...candidates] };
  const checked = quickPlacements(request, candidates);
  expect(checked).toHaveLength(5);
  expect(checked[0]).toBe(candidates[5]);
  expect(quickPlacements(request, candidates.slice(0, 5))).toEqual([]);
});
