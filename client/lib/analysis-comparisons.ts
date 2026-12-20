import type { AnalyzeResponse, DictionaryAnalysis } from "@shared/api";

export function getAnalysisComparisons(
  data: AnalyzeResponse,
): DictionaryAnalysis[] {
  return data.comparisons.length ? data.comparisons : [data];
}
