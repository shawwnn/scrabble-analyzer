import type { BoardTileInput, DictionaryName, Move } from "./api";

export type ForesightScenarioStatus =
  | "ready"
  | "partial"
  | "unavailable"
  | "error";

export type ForesightBingoRoute = Pick<
  Move,
  "word" | "row" | "col" | "direction" | "score"
>;

export type ForesightBingoMonitoring = {
  horizontal: number;
  vertical: number;
  routes: ForesightBingoRoute[];
  coverage: "analyzed-suggestions";
};

export type ForesightDrawAlternative = {
  tiles: string[];
  probability: number;
  futureScore: number;
};

export type ForesightScenario = {
  currentMove: Move;
  futureMove: Move | null;
  favorableTiles: string[];
  missingLetters: string[];
  requiredDrawCount: number;
  alternateDraws?: ForesightDrawAlternative[];
  /** Probability of the displayed physical tile route, separate from blank-adjusted availability. */
  drawPathProbability: number;
  /** Number of tiles expected in the next refill, including unrestricted fillers. */
  refillCount: number;
  drawProbability: number | null;
  probabilityStatus: "calculated" | "impossible" | "unavailable";
  expectedFutureScore: number | null;
  rankingScore: number | null;
  projectedScore: number | null;
  bingoMonitoring: ForesightBingoMonitoring;
  interveningResponse: Move | null;
  responseStatus: "not-modeled" | "provided";
  reason: string;
};

/** Rank certainty first, probability second, then projected score and stable ties. */
export function compareForesightScenarios(
  left: ForesightScenario,
  right: ForesightScenario,
): number {
  return (
    Number(!left.futureMove) - Number(!right.futureMove) ||
    left.requiredDrawCount - right.requiredDrawCount ||
    (right.drawProbability ?? -1) - (left.drawProbability ?? -1) ||
    (right.projectedScore ?? -1) - (left.projectedScore ?? -1) ||
    (right.rankingScore ?? -1) - (left.rankingScore ?? -1) ||
    right.currentMove.score - left.currentMove.score ||
    left.currentMove.word.localeCompare(right.currentMove.word) ||
    left.currentMove.row - right.currentMove.row ||
    left.currentMove.col - right.currentMove.col
  );
}

export type ForesightDrawPlay = Pick<Move, "word" | "score" | "row" | "col" | "direction" | "bingo"> & {
  draw: string[];
  probability: number;
};

export type ForesightCandidateGroup = {
  drawPlays?: ForesightDrawPlay[];
  id: string;
  currentMove: Move;
  branches: ForesightScenario[];
  status?: "searching" | "unavailable";
};

export type ForesightProgress = {
  completedCurrentPlays: number;
  totalCurrentPlays: number;
};

export function foresightCurrentPlayKey(move: Move): string {
  const tiles = move.tiles
    .slice()
    .sort((left, right) => left.row - right.row || left.col - right.col)
    .map(
      (tile) => `${tile.row},${tile.col}:${tile.letter}:${tile.blank ? 1 : 0}`,
    )
    .join("|");
  return `${move.word}|${move.direction}|${move.row},${move.col}|${tiles}`;
}

export function groupForesightScenarios(
  scenarios: ForesightScenario[],
  limit = 5,
): ForesightCandidateGroup[] {
  const groups = new Map<string, ForesightCandidateGroup>();
  for (const scenario of scenarios) {
    const id = foresightCurrentPlayKey(scenario.currentMove);
    const group = groups.get(id);
    if (group) group.branches.push(scenario);
    else
      groups.set(id, {
        id,
        currentMove: scenario.currentMove,
        branches: [scenario],
      });
  }
  for (const group of groups.values()) {
    group.branches.sort(compareForesightScenarios);
  }
  return [...groups.values()]
    .sort((left, right) => {
      const leftBest = left.branches[0];
      const rightBest = right.branches[0];
      if (leftBest && rightBest)
        return compareForesightScenarios(leftBest, rightBest);
      if (leftBest) return -1;
      if (rightBest) return 1;
      return left.currentMove.word.localeCompare(right.currentMove.word);
    })
    .slice(0, limit);
}

export type ForesightRequest = {
  board: BoardTileInput[];
  rack: string[];
  dictionary: DictionaryName;
  allowInvalidBoardWords?: boolean;
  scope?: "quick" | "expanded" | "selected";
  /** Quick checks preserve shortlist order. Expanded search enumerates independently. */
  candidates?: Move[];
  bag: string[];
  maxDrawTiles?: number;
  interveningResponse?: Move;
};

export type ForesightResponse = {
  status: ForesightScenarioStatus;
  scenarios: ForesightScenario[];
  candidateGroups?: ForesightCandidateGroup[];
  selectedGroup?: ForesightCandidateGroup;
  progress?: ForesightProgress;
  message?: string;
  durationMs?: number;
  scope?: ForesightRequest["scope"];
  bestImmediateScore?: number;
  timings?: { dictionaryMs: number; placementsMs: number; continuationsMs: number };
  cacheHit?: boolean;
};

export type ForesightStreamEvent =
  | { type: "progress"; response: ForesightResponse }
  | { type: "complete"; response: ForesightResponse }
  | { type: "error"; message: string };
