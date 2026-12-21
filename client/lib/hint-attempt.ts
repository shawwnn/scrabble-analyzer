import type { AnalyzeResponse, PlacedTile } from "@shared/api";
import { getAnalysisComparisons } from "./analysis-comparisons";
import { isValidCoordinate } from "@shared/coordinates";
import { buildAnalyzerResultsBoard } from "./analyzer-results";
import { validateMove } from "./game-data";
import { selectHintCandidates } from "./hint-candidates";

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
  if (tiles.some(tile => tile.blank && tile.letter === "?")) return { status: "blank" } as const;
  const draft = scoreDraft(data, tiles);
  if (draft?.status !== "valid") return { status: "invalid" } as const;

  const lists = getAnalysisComparisons(data).map(({ dictionary }) => data.playableWords?.[dictionary]);
  if (lists.some(words => !words)) return { status: "unverified" } as const;
  if (!lists.some(words => draft.words.every(word => words.includes(word)))) {
    return { status: "invalid-word" } as const;
  }
  return { status: "valid", score: draft.score, word: draft.words[0] } as const;
}

/** Use the original cutoff, even after the clues have narrowed to one placement. */
export function compareHintScore(score: number, cutoff: number | null, count = 3) {
  if (cutoff === null) return { status: "no-plays", message: "No playable words found." } as const;
  const gap = cutoff - score;
  if (gap <= 0) return { status: "success", score, gap: 0, message: "You reached the target!" } as const;
  const target = count === 3 ? "top 3" : "target";
  const message = `${gap} ${gap === 1 ? "point" : "points"} short of the ${target}.`;
  return { status: "short", score, gap, message } as const;
}

/** Pass only the original unfiltered response for the current challenge and the tentative tiles. */
export function checkHintAttempt(data: AnalyzeResponse, tiles: PlacedTile[]) {
  const { candidates, cutoff } = selectHintCandidates(data);
  if (cutoff === null) {
    const empty = getAnalysisComparisons(data).every(({ dictionary }) =>
      data.playableWords?.[dictionary]?.length === 0,
    );
    return empty ? compareHintScore(0, null) : { status: "unverified" } as const;
  }
  const attempt = validateHintAttempt(data, tiles);
  if (attempt.status !== "valid") return attempt;
  const result = compareHintScore(attempt.score, cutoff, candidates.length);
  if (result.status === "no-plays") return result;
  const target = candidates.length === 3 ? "Top 3 ✓" : "Target ✓";
  const outcome = result.status === "success" ? target : result.message;
  const message = `${attempt.word} · ${attempt.score} pts · ${outcome}`;
  return { ...result, message };
}
