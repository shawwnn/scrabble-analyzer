import type { AnalyzeResponse, DictionaryAnalysis, DictionaryName, Move } from "@shared/api";
import { expect, it } from "vitest";
import { getAnalysisComparisons } from "./analysis-comparisons";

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
