import type { AnalyzeRequest, BoardTileInput } from "@shared/api";
import { ANALYZER_WARMUP_DICTIONARIES } from "./analyzer-warmup";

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
