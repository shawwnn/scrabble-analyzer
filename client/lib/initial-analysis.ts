import type { AnalyzeRequest, BoardTileInput } from "@shared/api";
import { requestSharedAnalysis } from "./shared-analysis-cache";
import { ANALYZER_WARMUP_DICTIONARIES, waitForAnalyzerWarmup } from "./analyzer-warmup";

export function initialAnalysis(
  board: BoardTileInput[],
  rack: string[],
  allowInvalidBoardWords = false,
): AnalyzeRequest {
  return {
    board, rack, dictionaries: [...ANALYZER_WARMUP_DICTIONARIES],
    limitPerWordLength: 5, allowInvalidBoardWords,
  };
}

export async function loadInitialAnalysis(request: AnalyzeRequest) {
  await waitForAnalyzerWarmup(request.dictionaries).catch(() => undefined);
  return requestSharedAnalysis(request);
}
