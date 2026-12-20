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

function check(word: string) {
  const pendingMove = candidates.find((move) => move.word === word)!;
  return searchDefensiveForesight(
    { board, rack, candidates, pendingMove, dictionary: "CSW2024", bag: ["S", "T", "J"] },
    dictionary,
  ).candidateGroups!;
}

it("pins TRY ahead of higher scoring alternatives", () => {
  expect(candidates[5].word).toBe("TRY");
  expect(check("TRY")[0].currentMove).toEqual(candidates[5]);
});
