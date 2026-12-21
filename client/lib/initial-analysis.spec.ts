import { AnalysisRequestError, boardDictionaryIssues } from "./analyze-api";
import { expect, it } from "vitest";
import { initialAnalysis } from "./initial-analysis";
import { ANALYZER_WARMUP_DICTIONARIES } from "./analyzer-warmup";

it("shares Analyze defaults without leaking overrides or dictionary edits", () => {
  const override = initialAnalysis([], ["A"], true);
  expect(override.allowInvalidBoardWords).toBe(true);
  override.dictionaries.pop();
  const next = initialAnalysis([], ["A"]);
  expect(next.dictionaries).toEqual(ANALYZER_WARMUP_DICTIONARIES);
  expect(next.allowInvalidBoardWords).toBe(false);
});

it("allows a warning only for dictionary issues on the existing board", () => {
  const issue = '"XYZ" on the board is not in the word list.';
  expect(boardDictionaryIssues(new AnalysisRequestError("warning", [issue]))).toEqual([issue]);
  expect(boardDictionaryIssues(new AnalysisRequestError("mixed", [issue, "Invalid rack"]))).toEqual([]);
  expect(boardDictionaryIssues(new Error(issue))).toEqual([]);
});
