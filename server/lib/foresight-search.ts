import type { ForesightRequest, ForesightResponse } from "@shared/foresight";
import {
  foresightCurrentPlayKey,
  groupForesightScenarios,
} from "../../shared/foresight.js";
import type { Dictionary } from "./dictionary.js";
import { enumerateTileDraws } from "./foresight-combinations.js";
import { projectForesightBoard } from "./foresight-board.js";
import { exactDrawProbability } from "./foresight-probability.js";
import { findFutureEvidence } from "./foresight-future-evidence.js";

const MAX_CANDIDATES = 5;
const MAX_SCENARIOS = 24;
const MAX_BRANCHES_PER_CANDIDATE = 6;
const DEFAULT_MAX_DRAW_TILES = 7;

export function searchForesightScenarios(
  input: ForesightRequest,
  dictionary: Dictionary,
): ForesightResponse {
  const scenarios = [] as ForesightResponse["scenarios"];
  const seenCandidates = new Set<string>();
  let skipped = 0;
  let truncated = false;
  for (const currentMove of input.candidates) {
    const candidateKey = foresightCurrentPlayKey(currentMove);
    if (seenCandidates.has(candidateKey)) continue;
    seenCandidates.add(candidateKey);
    if (seenCandidates.size > MAX_CANDIDATES) {
      truncated = true;
      break;
    }
    if (scenarios.length >= MAX_SCENARIOS) {
      truncated = true;
      break;
    }
    const drawCount = 7 - currentMove.leftoverRack.length;
    if (currentMove.bingo || drawCount === 0) {
      scenarios.push({
        currentMove,
        futureMove: null,
        favorableTiles: [],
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
        reason: `Play ${currentMove.word} now; this is a current-turn discovery and needs no favorable draw.`,
      });
      continue;
    }
    if (drawCount < 1 || drawCount > (input.maxDrawTiles ?? DEFAULT_MAX_DRAW_TILES)) {
      skipped += 1;
      continue;
    }
    const projectedBoard = projectForesightBoard(input.board, currentMove);
    const board = input.interveningResponse
      ? projectForesightBoard(projectedBoard, input.interveningResponse)
      : projectedBoard;
    const remainingSlots = Math.min(
      MAX_SCENARIOS - scenarios.length,
      MAX_BRANCHES_PER_CANDIDATE,
    );
    const draws = enumerateTileDraws(input.bag, drawCount, remainingSlots);
    if (draws.length >= remainingSlots) truncated = true;
    for (const favorableTiles of draws) {
      const future = findFutureEvidence(
        board,
        [...currentMove.leftoverRack, ...favorableTiles],
        dictionary,
      );
      const futureMove = future.futureMove;
      if (!futureMove) continue;
      const probability = exactDrawProbability(input.bag, favorableTiles);
      const expectedFutureScore =
        probability === null ? null : futureMove.score * probability;
      scenarios.push({
        currentMove,
        futureMove,
        favorableTiles,
        drawProbability: probability,
        probabilityStatus: probability === null ? "impossible" : "calculated",
        expectedFutureScore,
        rankingScore:
          expectedFutureScore === null
            ? null
            : currentMove.score + expectedFutureScore,
        bingoMonitoring: future.bingoMonitoring,
        interveningResponse: input.interveningResponse ?? null,
        responseStatus: input.interveningResponse ? "provided" : "not-modeled",
        reason: `Score ${currentMove.score} now; draw ${favorableTiles.join(", ")} for ${futureMove.word} next.`,
      });
    }
  }
  scenarios.sort(
    (left, right) => (right.rankingScore ?? 0) - (left.rankingScore ?? 0),
  );
  return {
    status: scenarios.length ? (skipped || truncated ? "partial" : "ready") : "unavailable",
    scenarios: scenarios.slice(0, MAX_SCENARIOS),
    candidateGroups: groupForesightScenarios(scenarios, 5),
    ...((skipped || truncated)
      ? {
          message: [
            skipped ? `${skipped} candidates exceed the configured draw depth.` : "",
            truncated ? "Results were capped to keep the calculation bounded." : "",
          ].filter(Boolean).join(" "),
        }
      : {}),
  };
}
