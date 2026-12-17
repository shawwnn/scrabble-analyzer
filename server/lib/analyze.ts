import type {
  AnalysisFilter,
  AnalysisGroupSort,
  AnalysisMode,
  BoardTileInput,
  Move,
  MoveRecommendation,
  WordGroupSummary,
} from "@shared/api";
import { BOARD_SIZE, buildGrid, inBounds, readRun, wordOf, type Grid } from "./board.js";
import { parseCoordinate } from "../../shared/coordinates.js";
import type { Dictionary } from "./dictionary";
import { generateMoves } from "./movegen.js";
import { BINGO_BONUS, RACK_SIZE } from "./score.js";
import { performance } from "node:perf_hooks";
import { moveMatchesExactSequence } from "../../shared/exact-sequence.js";

const SUGGESTION_COUNT = 5;
const SUMMARY_GROUP_COUNT = 10;
const MAX_HOOK_COVERAGE_EXTRA = 20;
const MAX_SUGGESTIONS_PER_LENGTH = 100;
const SEQUENCE_GROUP_PAGE_SIZE = 50;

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
  return containsAllLetters(move.word, regularLetters)
    && (blankCount === 0 || move.tiles.filter((tile) => tile.blank === true).length >= blankCount);
}

function containsAnyFilterLetter(move: Move, letters: string): boolean {
  return [...new Set(letters)].some((letter) => letter === "?"
    ? containsBlankTile(move)
    : move.word.includes(letter));
}

export interface AnalysisOptions {
  mode?: AnalysisMode;
  limitPerWordLength?: number;
  allowInvalidBoardWords?: boolean;
  includeAllMoves?: boolean;
  filter?: AnalysisFilter;
  groupOffset?: number;
  groupSort?: AnalysisGroupSort;
  onTiming?: (timing: { moveGenerationMs: number; resultProcessingMs: number }) => void;
}

export interface AnalysisResult {
  issues: string[];
  warnings: string[];
  recommendation: MoveRecommendation | null;
  suggestions: Move[];
  foresightCandidates: Move[];
  groups: WordGroupSummary[];
  totalWordGroups: number;
  totalPlacements: number;
  allMoves?: Move[];
  suggestionCountsByLength: Record<string, number>;
  suggestionCountsByLengthAtLeast30: Record<string, number>;
}

export function analyzeBoard(
  tiles: BoardTileInput[],
  rack: string[],
  dictionary: Dictionary,
  options: AnalysisOptions = {},
): AnalysisResult {
  const mode = options.mode ?? "legacy";
  const limitPerWordLength = options.limitPerWordLength ?? SUGGESTION_COUNT;
  const { grid, issues } = buildGrid(tiles);
  if (issues.length > 0) return emptyAnalysis(issues);

  const invalidWords = findInvalidBoardWords(grid, dictionary);
  const warnings = invalidWords.map((word) => `"${word}" on the board is not in the word list.`);
  if (warnings.length > 0 && !options.allowInvalidBoardWords) {
    return {
      issues: warnings,
      warnings: [],
      recommendation: null,
      suggestions: [],
      foresightCandidates: [],
      groups: [],
      totalWordGroups: 0,
      totalPlacements: 0,
      suggestionCountsByLength: {},
      suggestionCountsByLengthAtLeast30: {},
    };
  }

  const moveGenerationStarted = performance.now();
  const moves = generateMoves(grid, dictionary, rack.map((letter) => letter.toUpperCase()));
  const moveGenerationMs = performance.now() - moveGenerationStarted;
  const resultProcessingStarted = performance.now();
  const candidateMoves = options.filter ? filterMoves(moves, options.filter) : moves;
  const allGroups = groupMovesByWord(candidateMoves);
  const canonicalGroups = rankWordGroups(groupMovesByWord(moves), Number.MAX_SAFE_INTEGER);
  const canonicalRanks = new Map(canonicalGroups.map((group) => [group.word, group.rank ?? 0]));
  const groupOrder = (a: WordGroupSummary, b: WordGroupSummary) => {
    const rankOrder = (canonicalRanks.get(a.word) ?? 0) - (canonicalRanks.get(b.word) ?? 0);
    const sort = options.filter?.sequence ? options.groupSort : undefined;
    if (!sort) return rankOrder;
    const value = sort.mode === "letters"
      ? a.word.length - b.word.length
      : sort.mode === "points"
        ? a.bestMove.score - b.bestMove.score
        : a.word.localeCompare(b.word);
    return value * (sort.direction === "ascending" ? 1 : -1) || rankOrder;
  };
  const groups = options.filter
    ? [...allGroups]
      .sort(groupOrder)
      .slice(
        options.filter.sequence ? options.groupOffset ?? 0 : 0,
        (options.filter.sequence ? options.groupOffset ?? 0 : 0)
          + (options.filter.sequence ? SEQUENCE_GROUP_PAGE_SIZE : SUMMARY_GROUP_COUNT),
      )
      .map((group) => ({ ...group, rank: canonicalRanks.get(group.word) ?? 0 }))
    : canonicalGroups.slice(0, SUMMARY_GROUP_COUNT);
  const suggestions = mode === "summary"
    ? groups.map(({ bestMove }) => bestMove)
    : rankMovesByLength(candidateMoves, limitPerWordLength, tiles.length > 0);
  const best = selectBestMove(candidateMoves);
  const suggestionCountsByLength = countByWordLength(candidateMoves);
  const suggestionCountsByLengthAtLeast30 = countByWordLength(candidateMoves.filter((move) => move.score >= 30));
  options.onTiming?.({ moveGenerationMs, resultProcessingMs: performance.now() - resultProcessingStarted });
  const result = {
    issues: [],
    warnings,
    recommendation: best ? { ...best, explanation: explain(best, rack.length) } : null,
    suggestions,
    foresightCandidates: canonicalGroups.slice(0, 50).map(({ bestMove }) => bestMove),
    groups,
    totalWordGroups: allGroups.length,
    totalPlacements: candidateMoves.length,
    ...(options.includeAllMoves ? { allMoves: moves } : {}),
    suggestionCountsByLength,
    suggestionCountsByLengthAtLeast30,
  } satisfies AnalysisResult;
  return result;
}

export function selectBestMove(moves: Move[]): Move | null {
  return moves.reduce<Move | null>((best, move) => {
    if (!best || compareMoves(move, best) < 0) return move;
    return best;
  }, null);
}

function rankMovesByLength(moves: Move[], limit: number, preserveBoardHookCoverage: boolean): Move[] {
  const groups = new Map<number, Move[]>();
  for (const move of moves) {
    const group = groups.get(move.wordLength);
    if (group) group.push(move);
    else groups.set(move.wordLength, [move]);
  }
  return [...groups.entries()]
    .sort(([lengthA], [lengthB]) => lengthB - lengthA)
    .flatMap(([, group]) => {
      const ordered = group.sort(compareMoves);
      const primary = ordered.slice(0, limit);
      if (!preserveBoardHookCoverage) return primary;

      // Keep a bounded amount of hook coverage without turning the response
      // into every legal move on an occupied board. The expanded request uses
      // a limit of 100, so it remains a hard cap at that size.
      const extraLimit = Math.min(
        MAX_HOOK_COVERAGE_EXTRA,
        Math.max(0, MAX_SUGGESTIONS_PER_LENGTH - limit),
      );
      if (extraLimit === 0) return primary;
      const hookMoves = ordered
        .slice(limit)
        .filter((move) => move.boardTilesUsed.length > 0)
        .slice(0, extraLimit);
      return [...primary, ...hookMoves];
    });
}

export function groupMovesByWord(moves: Move[]): WordGroupSummary[] {
  const groups = new Map<string, WordGroupSummary>();
  for (const move of moves) {
    const current = groups.get(move.word);
    if (!current) {
      groups.set(move.word, {
        id: move.word,
        word: move.word,
        bestMove: move,
        placementCount: 1,
      });
      continue;
    }
    current.placementCount += 1;
    if (compareMoves(move, current.bestMove) < 0) current.bestMove = move;
  }
  return [...groups.values()];
}

export function rankWordGroups(groups: WordGroupSummary[], limit = SUMMARY_GROUP_COUNT): WordGroupSummary[] {
  return [...groups]
    .sort((a, b) => compareMoves(a.bestMove, b.bestMove) || a.word.localeCompare(b.word))
    .slice(0, limit)
    .map((group, index) => ({ ...group, rank: index + 1 }));
}

export function filterMoves(moves: Move[], filter: AnalysisFilter): Move[] {
  if (filter.sequence) {
    return moves.filter((move) => moveMatchesExactSequence(
      move,
      filter.sequence ?? "",
      filter.extraBoardLetters ?? 0,
    ));
  }
  const contains = filter.contains?.trim().toUpperCase() ?? "";
  const coordinate = filter.coordinate?.trim().toUpperCase() ?? "";
  const target = coordinate ? parseCoordinate(coordinate) : null;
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
            || (contains === "?" ? tileAtTarget?.blank === true : move.word[index] === contains));
        })();
    return filter.exclude ? !matches : matches;
  });
}

function emptyAnalysis(issues: string[]): AnalysisResult {
  return {
    issues,
    warnings: [],
    recommendation: null,
    suggestions: [],
    foresightCandidates: [],
    groups: [],
    totalWordGroups: 0,
    totalPlacements: 0,
    suggestionCountsByLength: {},
    suggestionCountsByLengthAtLeast30: {},
  };
}

function countByWordLength(moves: Move[]): Record<string, number> {
  return moves.reduce<Record<string, number>>((counts, move) => {
    counts[move.wordLength] = (counts[move.wordLength] ?? 0) + 1;
    return counts;
  }, {});
}

export function compareMoves(a: Move, b: Move): number {
  if (a.score !== b.score) return b.score - a.score;
  if (a.row !== b.row) return a.row - b.row;
  if (a.col !== b.col) return a.col - b.col;
  if (a.direction !== b.direction) return a.direction === "horizontal" ? -1 : 1;
  if (a.word === b.word) return 0;
  return a.word < b.word ? -1 : 1;
}

export function findInvalidBoardWords(grid: Grid, dictionary: Dictionary): string[] {
  const invalid = new Set<string>();
  for (const [dr, dc] of [[0, 1], [1, 0]]) {
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        const isRunStart = !(inBounds(row - dr, col - dc) && grid[row - dr][col - dc]);
        if (!grid[row][col] || !isRunStart) continue;
        const run = readRun(grid, row, col, dr, dc);
        if (run.length < 2) continue;
        const word = wordOf(grid, run);
        if (!dictionary.isWord(word)) invalid.add(word);
      }
    }
  }
  return [...invalid];
}

function explain(move: Move, rackSize: number): string {
  if (move.bingo) {
    return `Uses all ${RACK_SIZE} rack tiles for a bingo, including the ${BINGO_BONUS}-point bonus.`;
  }
  return `No bingo is available. This is the highest-scoring legal play, using ` +
    `${move.tiles.length} of ${rackSize} tiles.`;
}
