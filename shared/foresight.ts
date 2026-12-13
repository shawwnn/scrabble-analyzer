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

export type ForesightScenario = {
  currentMove: Move;
  futureMove: Move | null;
  favorableTiles: string[];
  drawProbability: number | null;
  probabilityStatus: "calculated" | "impossible" | "unavailable";
  expectedFutureScore: number | null;
  rankingScore: number | null;
  bingoMonitoring: ForesightBingoMonitoring;
  interveningResponse: Move | null;
  responseStatus: "not-modeled" | "provided";
  reason: string;
};

export type ForesightCandidateGroup = {
  id: string;
  currentMove: Move;
  branches: ForesightScenario[];
};

export function foresightCurrentPlayKey(move: Move): string {
  const tiles = move.tiles
    .slice()
    .sort((left, right) => left.row - right.row || left.col - right.col)
    .map((tile) => `${tile.row},${tile.col}:${tile.letter}:${tile.blank ? 1 : 0}`)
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
    else groups.set(id, { id, currentMove: scenario.currentMove, branches: [scenario] });
  }
  for (const group of groups.values()) {
    group.branches.sort(
      (left, right) =>
        (right.drawProbability ?? -1) - (left.drawProbability ?? -1) ||
        (right.rankingScore ?? -1) - (left.rankingScore ?? -1),
    );
  }
  return [...groups.values()].slice(0, limit);
}

export type ForesightRequest = {
  board: BoardTileInput[];
  rack: string[];
  dictionary: DictionaryName;
  candidates: Move[];
  bag: string[];
  maxDrawTiles?: number;
  interveningResponse?: Move;
};

export type ForesightResponse = {
  status: ForesightScenarioStatus;
  scenarios: ForesightScenario[];
  candidateGroups?: ForesightCandidateGroup[];
  message?: string;
  durationMs?: number;
};
