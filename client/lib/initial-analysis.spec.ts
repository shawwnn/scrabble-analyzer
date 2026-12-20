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
