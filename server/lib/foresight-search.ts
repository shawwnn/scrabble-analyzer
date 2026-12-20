import type {
  ForesightCandidateGroup,
  ForesightDrawPlay,
  ForesightRequest,
  ForesightResponse,
  ForesightScenario,
} from "@shared/foresight";
import type { Move } from "@shared/api";
import { compareForesightScenarios } from "../../shared/foresight.js";
import { compareMoves, findInvalidBoardWords } from "./analyze.js";
import { buildGrid } from "./board.js";
import type { Dictionary } from "./dictionary.js";
import { projectForesightBoard } from "./foresight-board.js";
import { extendsCurrentWord, findForesightFutureBranches } from "./foresight-future-branches.js";
import { generateMoves } from "./movegen.js";
import {
  foresightCurrentPlayKey,
  groupForesightScenarios,
} from "../../shared/foresight.js";

const MAX_RESULT_WORDS = 5;
const MAX_BRANCHES_PER_CANDIDATE = 12;
const DEFAULT_MAX_DRAW_TILES = 7;

export function generateForesightCurrentMoves(
  input: ForesightRequest,
  dictionary: Dictionary,
) {
  const { grid, issues } = buildGrid(input.board);
  if (issues.length || (!input.allowInvalidBoardWords && findInvalidBoardWords(grid, dictionary).length))
    return [];

  const unique = new Map<string, Move>();
  for (const move of generateMoves(
    grid,
    dictionary,
    input.rack.map((tile) => tile.toUpperCase()),
  )) {
    unique.set(foresightCurrentPlayKey(move), move);
  }
  return [...unique.values()].sort(compareMoves);
}

export function quickPlacements(input: ForesightRequest, legal: Move[]) {
  const byKey = new Map(legal.map((move) => [foresightCurrentPlayKey(move), move]));
  const selected = new Set<Move>();
  for (const candidate of input.candidates ?? []) {
    const move = byKey.get(foresightCurrentPlayKey(candidate));
    if (!move) return [];
    selected.add(move);
    if (selected.size === MAX_RESULT_WORDS) break;
  }
  return [...selected];
}

function searchCurrentMove(
  input: ForesightRequest,
  dictionary: Dictionary,
  currentMove: Move,
  drawPlays?: ForesightDrawPlay[],
): ForesightResponse {
  const drawCount = currentMove.tiles.length;
  if (drawCount === 0 || (currentMove.bingo && input.bag.length === 0)) {
    const scenario: ForesightScenario = {
      currentMove,
      futureMove: null,
      favorableTiles: [],
      missingLetters: [],
      requiredDrawCount: 0,
      drawPathProbability: 1,
      refillCount: 0,
      drawProbability: 1,
      probabilityStatus: "calculated",
      expectedFutureScore: null,
      rankingScore: currentMove.score,
      projectedScore: currentMove.score,
      bingoMonitoring: {
        horizontal: 0,
        vertical: 0,
        routes: [],
        coverage: "analyzed-suggestions",
      },
      interveningResponse: input.interveningResponse ?? null,
      responseStatus: input.interveningResponse ? "provided" : "not-modeled",
      reason:
        drawCount === 0
          ? `Play ${currentMove.word} now; this play uses no rack tiles.`
          : `Play ${currentMove.word} now; the tile bag is empty, so this result has no follow-up draw.`,
    };
    return {
      status: "ready",
      scenarios: [scenario],
      candidateGroups: groupForesightScenarios([scenario], 1),
    };
  }

  if (
    drawCount < 1 ||
    drawCount > (input.maxDrawTiles ?? DEFAULT_MAX_DRAW_TILES)
  ) {
    return { status: "partial", scenarios: [], candidateGroups: [] };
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
    input.scope === "quick" ? 0 : input.scope === "expanded" ? 1 : input.scope === "selected" ? 2 : drawCount,
    Boolean(input.allowInvalidBoardWords && !input.interveningResponse),
    drawPlays,
  );
  const scenarios = branches.slice(0, MAX_BRANCHES_PER_CANDIDATE);
  return {
    status: "ready",
    scenarios,
    candidateGroups: groupForesightScenarios(scenarios, 1),
  };
}

function compareGroups(
  left: ForesightCandidateGroup,
  right: ForesightCandidateGroup,
): number {
  const leftBest = left.branches[0];
  const rightBest = right.branches[0];
  if (leftBest && rightBest)
    return compareForesightScenarios(leftBest, rightBest);
  if (leftBest) return -1;
  if (rightBest) return 1;
  return left.currentMove.word.localeCompare(right.currentMove.word);
}

function topWordGroups(
  byWord: ReadonlyMap<string, ForesightCandidateGroup>,
): ForesightCandidateGroup[] {
  return [...byWord.values()].sort(compareGroups).slice(0, MAX_RESULT_WORDS);
}

function responseForGroups(
  groups: ForesightCandidateGroup[],
  status: ForesightResponse["status"],
  progress?: ForesightResponse["progress"],
  message?: string,
  durationMs?: number,
): ForesightResponse {
  const scenarios = groups
    .flatMap(({ branches }) => branches)
    .sort(compareForesightScenarios);
  return {
    status,
    scenarios,
    candidateGroups: groups,
    ...(progress ? { progress } : {}),
    ...(message ? { message } : {}),
    ...(durationMs === undefined ? {} : { durationMs }),
  };
}

function updateBestWordGroup(
  byWord: Map<string, ForesightCandidateGroup>,
  group: ForesightCandidateGroup | undefined,
): void {
  if (!group?.branches.length) return;
  const word = group.currentMove.word;
  const current = byWord.get(word);
  if (!current || compareGroups(group, current) < 0) {
    byWord.set(word, { ...group, id: word });
  }
}

export function searchForesightScenarios(
  input: ForesightRequest,
  dictionary: Dictionary,
  currentMoves = generateForesightCurrentMoves(input, dictionary),
): ForesightResponse {
  const byWord = new Map<string, ForesightCandidateGroup>();
  let incomplete = false;
  for (const currentMove of currentMoves) {
    const result = searchCurrentMove(input, dictionary, currentMove);
    if (result.status === "partial") incomplete = true;
    updateBestWordGroup(byWord, result.candidateGroups?.[0]);
  }
  const groups = topWordGroups(byWord);
  const message =
    byWord.size > MAX_RESULT_WORDS
      ? `Searched ${currentMoves.length} legal plays; showing the five highest-ranked words.`
      : undefined;
  return responseForGroups(
    groups,
    groups.length ? (incomplete ? "partial" : "ready") : "unavailable",
    undefined,
    message,
  );
}

export async function searchForesightScenariosProgressively(
  input: ForesightRequest,
  dictionary: Dictionary,
  onProgress: (response: ForesightResponse) => void,
  dictionaryMs = 0,
  signal?: AbortSignal,
): Promise<ForesightResponse> {
  signal?.throwIfAborted();
  const generationStart = performance.now();
  const legal = generateForesightCurrentMoves(input, dictionary);
  const quick = input.scope === "quick";
  const focused = input.scope === "selected";
  const selected = (focused || input.scope === "expanded") && input.candidates?.length
    ? quickPlacements({ ...input, candidates: input.candidates.slice(0, 1) }, legal)[0]
    : undefined;
  const currentMoves = quick ? quickPlacements(input, legal)
    : focused ? (selected ? [selected] : [])
    : selected ? [selected, ...legal.filter((move) => move !== selected)] : legal;
  let selectedGroup: ForesightCandidateGroup | undefined;
  const byWord = new Map<string, ForesightCandidateGroup>();
  let incomplete = false;
  const placementsMs = performance.now() - generationStart;
  let continuationsMs = 0;
  const startedAt = Date.now();
  onProgress(
    responseForGroups([], "partial", {
      completedCurrentPlays: 0,
      totalCurrentPlays: currentMoves.length,
    }),
  );
  await new Promise<void>((resolve) => setImmediate(resolve));

  let lastGroups: ForesightCandidateGroup[] = [];
  for (const [index, currentMove] of currentMoves.entries()) {
    signal?.throwIfAborted();
    const start = performance.now();
    const drawPlays: ForesightDrawPlay[] | undefined = currentMove === selected ? [] : undefined;
    const result = searchCurrentMove(input, dictionary, currentMove, drawPlays);
    continuationsMs += performance.now() - start;
    if (result.status === "partial") incomplete = true;
    if (quick) {
      const id = foresightCurrentPlayKey(currentMove);
      const plays = result.scenarios.filter((branch) => branch.futureMove);
      const extension = plays.find((branch) => extendsCurrentWord(branch.futureMove!, currentMove));
      const branches = plays.slice(0, 3);
      if (extension && !branches.includes(extension)) branches[2] = extension;
      byWord.set(id, { id, currentMove, branches });
      await new Promise<void>((resolve) => setImmediate(resolve));
      continue;
    }
    const group = result.candidateGroups?.[0];
    if (currentMove === selected) {
      selectedGroup = {
        id: foresightCurrentPlayKey(currentMove), currentMove, branches: group?.branches ?? [], drawPlays,
      };
    }
    if (input.scope === "expanded" && group) byWord.set(group.id, group);
    else updateBestWordGroup(byWord, group);
    const progress = {
      completedCurrentPlays: index + 1,
      totalCurrentPlays: currentMoves.length,
    };
    const leaders = topWordGroups(byWord);
    const changed = leaders.some((group, i) => group !== lastGroups[i]);
    if (!focused && (changed || currentMove === selected)) {
      lastGroups = leaders;
      onProgress({
        selectedGroup,
        timings: { dictionaryMs, placementsMs, continuationsMs },
        ...responseForGroups(leaders, "partial", progress, undefined, Date.now() - startedAt),
      });
    }
    await new Promise<void>((resolve) => setImmediate(resolve));
  }

  signal?.throwIfAborted();
  const groups = quick ? [...byWord.values()] : topWordGroups(byWord);
  const message = focused
    ? selectedGroup ? "Checked one-tile plays and two-tile bingo draws." : "Select a current legal placement."
    : quick
    ? groups.length
      ? "Quick check uses only tiles you keep. The opponent could block your next play."
      : "No matching placements. Run Analyze again."
    : `Checked ${currentMoves.length} placements. Showing up to five plays.`;
  const final = responseForGroups(
    groups,
    groups.length ? (incomplete ? "partial" : "ready") : "unavailable",
    {
      completedCurrentPlays: currentMoves.length,
      totalCurrentPlays: currentMoves.length,
    },
    message,
    Date.now() - startedAt,
  );
  return {
    ...final, selectedGroup, scope: input.scope, bestImmediateScore: legal[0]?.score,
    timings: { dictionaryMs, placementsMs, continuationsMs },
  };
}
