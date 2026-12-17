import type { AnalysisGroupSort, Move } from "@shared/api";

export type SuggestionSortMode = AnalysisGroupSort["mode"];
export type SuggestionSortDirection = AnalysisGroupSort["direction"];
export type SuggestionSortState = AnalysisGroupSort;

export function nextSuggestionSortState(current: SuggestionSortState, mode: SuggestionSortMode): SuggestionSortState {
  if (current.mode === mode) {
    return { mode, direction: current.direction === "ascending" ? "descending" : "ascending" };
  }
  return { mode, direction: mode === "alphabetical" ? "ascending" : "descending" };
}

function comparePosition(a: Move, b: Move): number {
  return a.row - b.row || a.col - b.col || a.word.localeCompare(b.word);
}

export function sortSuggestionMoves(moves: Move[], state: SuggestionSortState): Move[] {
  if (state.mode === "letters") {
    const grouped = new Map<number, Move[]>();
    moves.forEach((move) => {
      const group = grouped.get(move.wordLength);
      if (group) group.push(move);
      else grouped.set(move.wordLength, [move]);
    });
    return [...grouped.keys()]
      .sort((a, b) => state.direction === "ascending" ? a - b : b - a)
      .flatMap((length) => grouped.get(length) ?? []);
  }

  return [...moves].sort((a, b) => {
    const primary = state.mode === "points" ? b.score - a.score : a.word.localeCompare(b.word);
    const ascending = state.direction === "ascending";
    const factor = state.mode === "points" ? (ascending ? -1 : 1) : (ascending ? 1 : -1);
    const directed = primary * factor;
    return directed || comparePosition(a, b);
  });
}
