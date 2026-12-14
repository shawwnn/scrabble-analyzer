import type {
  ForesightCandidateGroup,
  ForesightRequest,
  ForesightResponse,
} from "@shared/foresight";
import { compareMoves } from "./analyze.js";
import type { Dictionary } from "./dictionary.js";
import { projectForesightBoard } from "./foresight-board.js";
import { findForesightFutureBranches } from "./foresight-future-branches.js";
import {
  foresightCurrentPlayKey,
  groupForesightScenarios,
} from "../../shared/foresight.js";

const MAX_CANDIDATE_WORDS = 5;
const MAX_BRANCHES_PER_CANDIDATE = 12;
const DEFAULT_MAX_DRAW_TILES = 7;

function uniqueWordCandidates(supplied: ForesightRequest["candidates"]) {
  const bestByWord = new Map<string, ForesightRequest["candidates"][number]>();
  for (const move of supplied) {
    const current = bestByWord.get(move.word);
    if (!current || compareMoves(move, current) < 0)
      bestByWord.set(move.word, move);
  }
  return [...bestByWord.values()].sort(compareMoves);
}

export function searchForesightScenarios(
  input: ForesightRequest,
  dictionary: Dictionary,
): ForesightResponse {
  const candidatePool = uniqueWordCandidates(input.candidates);
  const currentMoves = candidatePool.slice(0, MAX_CANDIDATE_WORDS);
  let truncated = candidatePool.length > currentMoves.length;
  let skipped = 0;
  const scenarios = [] as ForesightResponse["scenarios"];

  for (const currentMove of currentMoves) {
    const drawCount = 7 - currentMove.leftoverRack.length;
    if (currentMove.bingo || drawCount === 0) {
      scenarios.push({
        currentMove,
        futureMove: null,
        favorableTiles: [],
        refillCount: 0,
        drawProbability: 1,
        probabilityStatus: "calculated",
        expectedFutureScore: null,
        rankingScore: currentMove.score,
        bingoMonitoring: {
          horizontal: 0,
          vertical: 0,
          routes: [],
          coverage: "analyzed-suggestions",
        },
        interveningResponse: input.interveningResponse ?? null,
        responseStatus: input.interveningResponse ? "provided" : "not-modeled",
        reason: `Play ${currentMove.word} now; this current-turn play needs no future draw analysis.`,
      });
      continue;
    }
    if (
      drawCount < 1 ||
      drawCount > (input.maxDrawTiles ?? DEFAULT_MAX_DRAW_TILES)
    ) {
      skipped += 1;
      continue;
    }

    const projectedBoard = projectForesightBoard(input.board, currentMove);
    const board = input.interveningResponse
      ? projectForesightBoard(projectedBoard, input.interveningResponse)
      : projectedBoard;
    const branches = findForesightFutureBranches(
      board,
      currentMove.leftoverRack,
      drawCount,
      input.bag,
      dictionary,
      currentMove,
      input.interveningResponse ?? null,
    );
    if (branches.length > MAX_BRANCHES_PER_CANDIDATE) truncated = true;
    scenarios.push(...branches.slice(0, MAX_BRANCHES_PER_CANDIDATE));
  }

  scenarios.sort(
    (left, right) => (right.rankingScore ?? 0) - (left.rankingScore ?? 0),
  );
  return {
    status: scenarios.length
      ? skipped || truncated
        ? "partial"
        : "ready"
      : "unavailable",
    scenarios,
    candidateGroups: groupForesightScenarios(scenarios, MAX_CANDIDATE_WORDS),
    ...(skipped || truncated
      ? {
          message: [
            skipped
              ? `${skipped} candidates exceed the configured draw depth.`
              : "",
            truncated
              ? "Results were capped to five current words and ranked future branches."
              : "",
          ]
            .filter(Boolean)
            .join(" "),
        }
      : {}),
  };
}

export async function searchForesightScenariosProgressively(
  input: ForesightRequest,
  dictionary: Dictionary,
  onProgress: (response: ForesightResponse) => void,
): Promise<ForesightResponse> {
  const allCandidates = uniqueWordCandidates(input.candidates);
  const currentMoves = allCandidates.slice(0, MAX_CANDIDATE_WORDS);
  const scenarios: ForesightResponse["scenarios"] = [];
  const candidateGroups: ForesightCandidateGroup[] = [];
  const messages = new Set<string>();
  let incomplete = allCandidates.length > currentMoves.length;
  const startedAt = Date.now();

  for (const [index, currentMove] of currentMoves.entries()) {
    const searchingGroup: ForesightCandidateGroup = {
      id: foresightCurrentPlayKey(currentMove),
      currentMove,
      branches: [],
      status: "searching",
    };
    onProgress({
      status: "partial",
      scenarios: scenarios.slice(),
      candidateGroups: [...candidateGroups, searchingGroup],
      progress: {
        completedCurrentPlays: index,
        totalCurrentPlays: currentMoves.length,
      },
      durationMs: Date.now() - startedAt,
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    const result = searchForesightScenarios(
      { ...input, candidates: [currentMove] },
      dictionary,
    );
    if (result.status === "partial") incomplete = true;
    if (result.message) messages.add(result.message);
    candidateGroups.push(
      result.candidateGroups?.[0] ?? { ...searchingGroup, status: "unavailable" },
    );
    scenarios.push(...result.scenarios);
    scenarios.sort(
      (left, right) => (right.rankingScore ?? 0) - (left.rankingScore ?? 0),
    );
    onProgress({
      status: "partial",
      scenarios: scenarios.slice(),
      candidateGroups: candidateGroups.slice(),
      progress: {
        completedCurrentPlays: index + 1,
        totalCurrentPlays: currentMoves.length,
      },
      durationMs: Date.now() - startedAt,
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
  }

  return {
    status: scenarios.length ? (incomplete ? "partial" : "ready") : "unavailable",
    scenarios,
    candidateGroups,
    progress: {
      completedCurrentPlays: currentMoves.length,
      totalCurrentPlays: currentMoves.length,
    },
    durationMs: Date.now() - startedAt,
    ...(incomplete || messages.size
      ? { message: [...messages].join(" ") || "Some current plays were not searched." }
      : {}),
  };
}
