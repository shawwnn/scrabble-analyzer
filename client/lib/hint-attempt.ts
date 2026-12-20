import type { AnalyzeResponse, PlacedTile } from "@shared/api";
import { getAnalysisComparisons } from "./analysis-comparisons";
import { isValidCoordinate } from "@shared/coordinates";
import { buildAnalyzerResultsBoard } from "./analyzer-results";
import { validateMove } from "./game-data";

/** Check inventory and geometry only. Dictionary validation still needs every formed word. */
export function scoreDraft(position: Pick<AnalyzeResponse, "board" | "rack">, tiles: PlacedTile[]) {
  const { board } = buildAnalyzerResultsBoard(position.board, []);
  const rack = [...position.rack];
  for (const { row, col, letter, blank } of tiles) {
    if (!isValidCoordinate(row, col) || board[`${row},${col}`] || !/^[A-Z]$/.test(letter)) return null;
    const index = rack.indexOf(blank ? "?" : letter);
    if (index < 0) return null;
    rack.splice(index, 1);
  }
  const pending = buildAnalyzerResultsBoard([], tiles).board;
  if (Object.keys(pending).length !== tiles.length) return null;
  return validateMove(board, pending);
}

export function validateHintAttempt(data: AnalyzeResponse, tiles: PlacedTile[]) {
  if (!tiles.length) return { status: "empty" } as const;
  const draft = scoreDraft(data, tiles);
  if (draft?.status !== "valid") return { status: "invalid" } as const;

  const lists = getAnalysisComparisons(data).map(({ dictionary }) => data.playableWords?.[dictionary]);
  if (lists.some(words => !words)) return { status: "unverified" } as const;
  if (!lists.some(words => draft.words.every(word => words.includes(word)))) {
    return { status: "invalid" } as const;
  }
  return { status: "valid", score: draft.score } as const;
}
