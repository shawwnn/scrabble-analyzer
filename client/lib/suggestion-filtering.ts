import type { AnalysisFilter, Move } from "@shared/api";
import { parseCoordinate } from "@shared/coordinates";
import { moveMatchesExactSequence } from "@shared/exact-sequence";
import type { SuggestionSortState } from "@/lib/suggestion-sorting";

export type TargetedMoveFilter = AnalysisFilter;
export type FilterGroupsOptions = {
  offset?: number;
  sort?: SuggestionSortState;
  isCurrent?: () => boolean;
  preserveSelection?: boolean;
};

export const MINIMUM_SCORE_FILTER = 30;

function containsAllLetters(word: string, letters: string): boolean {
  const remaining = new Map<string, number>();
  for (const letter of word) remaining.set(letter, (remaining.get(letter) ?? 0) + 1);
  for (const letter of letters) {
    const count = remaining.get(letter) ?? 0;
    if (count === 0) return false;
    remaining.set(letter, count - 1);
  }
  return true;
}

function containsBlankTile(move: Move): boolean {
  return move.tiles.some((tile) => tile.blank === true);
}

function containsAllFilterLetters(move: Move, letters: string): boolean {
  const regularLetters = letters.replace(/\?/g, "");
  const blankCount = [...letters].filter((letter) => letter === "?").length;
  return containsAllLetters(move.word.toUpperCase(), regularLetters)
    && (blankCount === 0 || move.tiles.filter((tile) => tile.blank === true).length >= blankCount);
}

function containsAnyFilterLetter(move: Move, letters: string): boolean {
  return [...new Set(letters)].some((letter) => letter === "?"
    ? containsBlankTile(move)
    : move.word.toUpperCase().includes(letter));
}

/** Returns moves at or above the score threshold used by the results toggle. */
export function filterMovesByMinimumScore(
  moves: Move[],
  minimumScore = MINIMUM_SCORE_FILTER,
): Move[] {
  return moves.filter((move) => move.score >= minimumScore);
}

/** Returns moves whose main word contains the requested text or uses it at the requested square. */
export function filterSuggestionMoves(
  moves: Move[],
  filter: TargetedMoveFilter,
): Move[] {
  if (filter.sequence) return moves.filter((move) =>
    moveMatchesExactSequence(move, filter.sequence ?? "", filter.extraBoardLetters ?? 0));
  const coordinate = filter.coordinate?.trim().toUpperCase() ?? "";
  const target = coordinate ? parseCoordinate(coordinate) : null;
  const contains = filter.contains?.trim().toUpperCase() ?? "";
  if (
    (!target && coordinate)
    || (!contains && !target)
    || (contains && !/^[A-Z?]+$/.test(contains))
    || (target && contains.length > 1)
  ) return [];

  return moves.filter((move) => {
    const matches = !target
      ? filter.exclude
        ? containsAnyFilterLetter(move, contains)
        : containsAllFilterLetters(move, contains)
      : (() => {
          const index = move.direction === "horizontal"
            ? target.row === move.row ? target.col - move.col : -1
            : target.col === move.col ? target.row - move.row : -1;
          const tileAtTarget = move.tiles.find((tile) => tile.row === target.row && tile.col === target.col);
          return index >= 0 && index < move.word.length && (!contains
            || (contains === "?" ? tileAtTarget?.blank === true : move.word[index]?.toUpperCase() === contains));
        })();
    return filter.exclude ? !matches : matches;
  });
}
