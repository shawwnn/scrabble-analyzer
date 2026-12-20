import type { AnalyzeResponse, DictionaryAnalysis, DictionaryName, Move } from "@shared/api";
import { expect, it } from "vitest";
import { getAnalysisComparisons } from "./analysis-comparisons";
import { collectHintCandidates } from "./hint-candidates";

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
