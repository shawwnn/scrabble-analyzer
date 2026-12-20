import type { AnalyzeResponse, DictionaryAnalysis, DictionaryName, Move } from "@shared/api";
import { expect, it } from "vitest";
import { getAnalysisComparisons } from "./analysis-comparisons";
import { collectHintCandidates, rankHintCandidates, selectHintCandidates } from "./hint-candidates";

function section(dictionary: DictionaryName, ...suggestions: Move[]): DictionaryAnalysis {
  return {
    dictionary, suggestions, groups: [], recommendation: null,
    totalWordGroups: suggestions.length, totalPlacements: suggestions.length, suggestionCountsByLength: {},
  };
}

function summary(primary: DictionaryAnalysis, ...comparisons: DictionaryAnalysis[]): AnalyzeResponse {
  return { ...primary, comparisons, board: [], rack: [], mode: "summary" };
}

it("reads each comparison once even when the primary is repeated at the top level", () => {
  const first = section("CSW2024");
  const second = section("NWL2023");
  expect(getAnalysisComparisons(summary(first, first, second))).toEqual([first, second]);
});

it("uses the primary when no comparisons are present", () => {
  const only = summary(section("CSW2024"));
  expect(getAnalysisComparisons(only)).toEqual([only]);
});

function move(word: string, score: number, row = 7): Move {
  return {
    word, score, row, col: 7, wordLength: word.length, direction: "horizontal", firstTile: null,
    tiles: [], rackTilesUsed: 0, leftoverRack: [], hooks: [], boardTilesUsed: [],
    bingo: false, bingoBonus: 0, crosswords: [],
  };
}

it("keeps the best placement and every reporting dictionary once", () => {
  const best = move("BREAK", 48, 5);
  const first = section("CSW2024", move("BREAK", 46), move("BREAK", 40));
  const second = section("NWL2023");
  second.groups = [{ id: best.word, word: best.word, bestMove: best, placementCount: 2 }];
  const expected = [{ move: best, dictionaries: new Set(["CSW2024", "NWL2023"]) }];
  expect(collectHintCandidates([first, second])).toEqual(expected);
  expect(collectHintCandidates([second, first])).toEqual(expected);
});

it("uses Analyze tie order for placements and the third slot without mutating the response", () => {
  const first = section("CSW2024", move("BEAK", 43, 9), move("BREAK", 48, 8));
  const other = section("NWL2023", move("BRAKE", 43), move("BREAK", 48, 6), move("BAKER", 46));
  const original = structuredClone([first, other]);
  for (const sections of [[first, other], [other, first]]) {
    const ranked = rankHintCandidates(sections);
    expect(ranked.map(({ move }) => move.word)).toEqual(["BREAK", "BAKER", "BRAKE"]);
    expect(ranked[0].move.row).toBe(6);
  }
  expect([first, other]).toEqual(original);
});

it("has no cutoff for an empty result and no label in single dictionary mode", () => {
  const empty = summary(section("CSW2024"));
  expect(selectHintCandidates(empty)).toEqual({ candidates: [], cutoff: null });
  const one = selectHintCandidates(summary(section("NWL2023", move("AT", 8))));
  expect(one.cutoff).toBe(8);
  expect(one.candidates[0].label).toBeNull();
});

it("labels exclusive words in either dictionary and uses the last qualifying score", () => {
  const first = section("CSW2024", move("CAT", 18), move("AT", 8));
  const second = section("NWL2023", move("CAT", 15));
  const two = selectHintCandidates(summary(first, first, second));
  expect(two.cutoff).toBe(8);
  expect(two.candidates.map(c => c.label)).toEqual([null, "CSW2024 only"]);
  const third = section("NWL2023", move("CAT", 15), move("ACT", 12), move("TA", 5));
  const three = selectHintCandidates(summary(first, first, third));
  expect(three.cutoff).toBe(8);
  expect(three.candidates.map(c => c.label)).toEqual([null, "NWL2023 only", "CSW2024 only"]);
});
