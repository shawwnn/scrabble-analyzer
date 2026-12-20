import type { ForesightDrawPlay } from "../../shared/foresight.js";
import type { Grid } from "./board.js";
import type { BoardTileInput, Move } from "@shared/api";
import type {
  ForesightBingoMonitoring,
  ForesightScenario,
} from "@shared/foresight";
import { compareForesightScenarios } from "../../shared/foresight.js";
import { compareMoves, findInvalidBoardWords } from "./analyze.js";
import { buildGrid } from "./board.js";
import type { Dictionary } from "./dictionary.js";
import { generateMoves } from "./movegen.js";
import {
  favorableDrawProbability,
  favorableDrawProbabilityWithBlanks,
} from "./foresight-probability.js";
import { scoreMove } from "./score.js";
import { tilePoints } from "../../shared/tiles.js";

const MAX_ROUTE_CANDIDATES = 96;

type RouteCandidate = {
  move: Move;
  draw: string[];
  missingLetters: string[];
  probability: number;
  pathProbability: number;
  estimate: number;
  directExtension: boolean;
};

type RequirementVariant = { draw: string[]; missingLetters: string[] };

function count(tiles: ReadonlyArray<string>): Map<string, number> {
  const result = new Map<string, number>();
  for (const tile of tiles) {
    const letter = tile.toUpperCase();
    result.set(letter, (result.get(letter) ?? 0) + 1);
  }
  return result;
}

function requirementVariants(
  move: Move,
  leave: ReadonlyArray<string>,
  bagCounts: ReadonlyMap<string, number>,
): RequirementVariant[] {
  const leaveCounts = count(leave);
  const missing: string[] = [];
  for (const tile of move.tiles) {
    const letter = tile.letter.toUpperCase();
    const left = leaveCounts.get(letter) ?? 0;
    if (left > 0) leaveCounts.set(letter, left - 1);
    else if ((leaveCounts.get("?") ?? 0) > 0) {
      leaveCounts.set("?", (leaveCounts.get("?") ?? 0) - 1);
    } else missing.push(letter);
  }
  if (missing.length > 7) return [];

  let variants: string[][] = [[]];
  for (const letter of missing) {
    const next: string[][] = [];
    for (const variant of variants) {
      for (const option of [letter, "?"]) {
        const used = variant.filter((tile) => tile === option).length;
        if (used < (bagCounts.get(option) ?? 0))
          next.push([...variant, option]);
      }
    }
    variants = next;
  }
  return variants.map((draw) => ({ draw, missingLetters: [...missing] }));
}

function routeKey(move: Move): string {
  return `${move.word}|${move.row},${move.col}|${move.direction}`;
}

function expectedEstimate(
  move: Move,
  draw: string[],
  probability: number,
): number {
  const gainedFaceValue = draw.reduce(
    (total, letter) => total + (tilePoints[letter] ?? 0),
    0,
  );
  return probability * (move.score + gainedFaceValue + 1);
}

function scoreWithDraw(
  move: Move,
  leave: ReadonlyArray<string>,
  draw: ReadonlyArray<string>,
  grid: Grid,
): Move | null {
  const leaveCounts = count(leave);
  const drawCounts = count(draw);
  const tiles = [] as Move["tiles"];
  for (const tile of move.tiles) {
    const letter = tile.letter.toUpperCase();
    if ((leaveCounts.get(letter) ?? 0) > 0) {
      leaveCounts.set(letter, (leaveCounts.get(letter) ?? 0) - 1);
      tiles.push({ ...tile, letter, blank: false });
    } else if ((leaveCounts.get("?") ?? 0) > 0) {
      leaveCounts.set("?", (leaveCounts.get("?") ?? 0) - 1);
      tiles.push({ ...tile, letter, blank: true });
    } else if ((drawCounts.get(letter) ?? 0) > 0) {
      drawCounts.set(letter, (drawCounts.get(letter) ?? 0) - 1);
      tiles.push({ ...tile, letter, blank: false });
    } else if ((drawCounts.get("?") ?? 0) > 0) {
      drawCounts.set("?", (drawCounts.get("?") ?? 0) - 1);
      tiles.push({ ...tile, letter, blank: true });
    } else return null;
  }

  for (const tile of tiles) {
    grid[tile.row][tile.col] = {
      letter: tile.letter,
      blank: tile.blank ?? false,
    };
  }
  const scored = scoreMove(grid, tiles, move.direction, move.row, move.col);
  for (const tile of tiles) grid[tile.row][tile.col] = null;
  return {
    ...move,
    firstTile: tiles[0] ? { ...tiles[0] } : null,
    tiles,
    score: scored.score,
    crosswords: scored.crosswords,
    bingoBonus: scored.bingoBonus,
    bingo: tiles.length === 7,
  };
}

export function extendsCurrentWord(future: Move, current: Move): boolean {
  if (future.direction !== current.direction || future.word.length !== current.word.length + 1) return false;
  const vertical = current.direction === "vertical";
  const offset = vertical ? current.row - future.row : current.col - future.col;
  const aligned = vertical ? current.col === future.col : current.row === future.row;
  return aligned && (offset === 0 || offset === 1) && future.word.startsWith(current.word, offset);
}

function makeBingoMonitor(moves: RouteCandidate[]): ForesightBingoMonitoring {
  const routes = moves
    .filter(({ move }) => move.bingo)
    .sort((left, right) => right.estimate - left.estimate)
    .slice(0, 12)
    .map(({ move }) => ({
      word: move.word,
      row: move.row,
      col: move.col,
      direction: move.direction,
      score: move.score,
    }));
  return {
    horizontal: routes.filter((route) => route.direction === "horizontal")
      .length,
    vertical: routes.filter((route) => route.direction === "vertical").length,
    routes,
    coverage: "analyzed-suggestions",
  };
}

function uniqueRouteDrawCandidates(
  candidates: RouteCandidate[],
): RouteCandidate[] {
  const unique = new Map<string, RouteCandidate>();
  for (const candidate of candidates) {
    const key = `${routeKey(candidate.move)}|${[...candidate.draw].sort().join("")}`;
    const current = unique.get(key);
    if (!current || candidate.estimate > current.estimate)
      unique.set(key, candidate);
  }
  return [...unique.values()].sort(
    (left, right) =>
      left.missingLetters.length - right.missingLetters.length ||
      right.probability - left.probability ||
      right.estimate - left.estimate ||
      compareMoves(left.move, right.move),
  );
}

function selectRoutesToScore(candidates: RouteCandidate[]): RouteCandidate[] {
  const bestPerDraw = new Map<string, RouteCandidate>();
  for (const candidate of candidates) {
    if (candidate.draw.length !== 1) continue;
    const key = candidate.draw[0];
    const current = bestPerDraw.get(key);
    if (!current || candidate.estimate > current.estimate)
      bestPerDraw.set(key, candidate);
  }
  const guaranteed = candidates
    .filter((candidate) => candidate.draw.length === 0)
    .slice(0, 8);
  const extensions = candidates.filter(
    (candidate) => candidate.directExtension,
  );
  const selected = new Map<string, RouteCandidate>();
  for (const candidate of [
    ...guaranteed,
    ...extensions,
    ...bestPerDraw.values(),
    ...candidates.slice(0, 24),
  ]) {
    selected.set(
      `${routeKey(candidate.move)}|${[...candidate.draw].sort().join("")}`,
      candidate,
    );
  }
  return [...selected.values()].slice(0, MAX_ROUTE_CANDIDATES);
}

function preferScenario(
  left: ForesightScenario,
  right: ForesightScenario,
): boolean {
  return compareForesightScenarios(left, right) < 0;
}

function groupDrawOptionsByPlacement(
  branches: ForesightScenario[],
): ForesightScenario[] {
  const byWord = new Map<string, ForesightScenario[]>();
  for (const branch of branches) {
    const word = branch.futureMove && routeKey(branch.futureMove);
    if (!word) continue;
    const group = byWord.get(word) ?? [];
    group.push(branch);
    byWord.set(word, group);
  }

  return [...byWord.values()].map((options) => {
    const primary = options.reduce((best, option) =>
      preferScenario(option, best) ? option : best,
    );
    const primaryRoute = primary.futureMove && routeKey(primary.futureMove);
    const seenDraws = new Set([primary.favorableTiles.slice().sort().join("")]);
    const alternateDraws = options
      .filter(
        (option) =>
          option.futureMove && routeKey(option.futureMove) === primaryRoute,
      )
      .filter((option) => {
        const key = option.favorableTiles.slice().sort().join("");
        if (seenDraws.has(key)) return false;
        seenDraws.add(key);
        return true;
      })
      .map((option) => ({
        tiles: option.favorableTiles,
        probability: option.drawPathProbability,
        futureScore: option.futureMove?.score ?? 0,
      }));
    return { ...primary, ...(alternateDraws.length ? { alternateDraws } : {}) };
  });
}

function selectVisibleBranches(
  branches: ForesightScenario[],
  current: Move,
): ForesightScenario[] {
  const selected = new Map<string, ForesightScenario>();
  const directExtensions = branches.filter(
    ({ futureMove }) =>
      futureMove && extendsCurrentWord(futureMove, current),
  );
  const guaranteedExtensions = directExtensions.filter(
    (branch) => branch.requiredDrawCount === 0,
  );
  const guaranteedOther = branches
    .filter(
      (branch) =>
        branch.requiredDrawCount === 0 && !directExtensions.includes(branch),
    )
    .sort(compareForesightScenarios);
  const likelyExtensions = directExtensions
    .filter((branch) => branch.requiredDrawCount > 0)
    .sort(compareForesightScenarios);
  const add = (items: ForesightScenario[], limit: number) => {
    let added = 0;
    for (const branch of items) {
      if (added >= limit) break;
      const key = branch.futureMove ? routeKey(branch.futureMove) : branch.reason;
      if (selected.has(key)) continue;
      selected.set(key, branch);
      added += 1;
    }
  };
  add(guaranteedExtensions, 2);
  add(guaranteedOther, 2);
  add(likelyExtensions, 6);
  const remainingSlots = Math.max(0, 12 - selected.size);
  add(branches.slice().sort(compareForesightScenarios), remainingSlots);
  return [...selected.values()].sort(compareForesightScenarios).slice(0, 12);
}

export function findForesightFutureBranches(
  board: ReadonlyArray<BoardTileInput>,
  leave: ReadonlyArray<string>,
  drawCount: number,
  bag: ReadonlyArray<string>,
  dictionary: Dictionary,
  currentMove: Move,
  interveningResponse: Move | null,
  maxMissing = drawCount,
  allowExistingMismatch = false,
  drawPlays?: ForesightDrawPlay[],
): ForesightScenario[] {
  const actualDrawCount = Math.min(drawCount, bag.length);
  const { grid, issues } = buildGrid(board as BoardTileInput[]);
  if (issues.length || (!allowExistingMismatch && findInvalidBoardWords(grid, dictionary).length))
    return [];
  const slots = Math.min(maxMissing, actualDrawCount);
  const futureRack = [
    ...leave,
    ...Array.from({ length: slots }, () => "?"),
  ];
  const futureMoves = generateMoves(grid, dictionary, futureRack, {
    leave,
    bag,
    drawCount: slots,
  });
  const possible: RouteCandidate[] = [];
  const pathCache = new Map<string, number>();
  const probabilityCache = new Map<string, number | null>();
  const bagCounts = count(bag);
  for (const move of futureMoves) {
    for (const variant of requirementVariants(move, leave, bagCounts)) {
      const { draw, missingLetters } = variant;
      if (draw.length > slots) continue;
      // Two-tile depth is reserved for seven-tile plays on a single selected placement.
      if (drawPlays && draw.length === 2 && !move.bingo) continue;
      const probabilityKey = [...missingLetters].sort().join("");
      if (!probabilityCache.has(probabilityKey)) {
        probabilityCache.set(
          probabilityKey,
          favorableDrawProbabilityWithBlanks(
            bag,
            missingLetters,
            actualDrawCount,
          ),
        );
      }
      const probability = probabilityCache.get(probabilityKey) ?? null;
      if (probability === null || probability <= 0) continue;
      const path = [...draw].sort().join("");
      if (!pathCache.has(path)) {
        pathCache.set(path, draw.length ? favorableDrawProbability(bag, draw, actualDrawCount) ?? 0 : 1);
      }
      const pathProbability = pathCache.get(path)!;
      possible.push({
        move,
        draw,
        missingLetters,
        probability,
        pathProbability,
        estimate: expectedEstimate(move, draw, pathProbability),
        directExtension: extendsCurrentWord(move, currentMove),
      });
    }
  }

  const uniqueCandidates = uniqueRouteDrawCandidates(possible);
  if (drawPlays) {
    const seen = new Set<string>();
    const examples = uniqueCandidates.filter(({ move, draw }) =>
      draw.length && (move.bingo || (maxMissing === 2 && draw.length === 1))
    );
    examples.sort((a, b) => Number(a.draw.includes("?")) - Number(b.draw.includes("?")));
    const otherWords = new Map<string, ForesightDrawPlay>();
    for (const { move, draw, pathProbability } of examples) {
      if (seen.has(routeKey(move))) continue;
      const scored = scoreWithDraw(move, leave, draw, grid);
      if (!scored) continue;
      seen.add(routeKey(move));
      const { word, row, col, direction, score, bingo } = scored;
      const play = { word, row, col, direction, score, bingo, draw, probability: pathProbability };
      if (bingo) drawPlays.push(play);
      else if ((otherWords.get(word)?.score ?? -1) < score) otherWords.set(word, play);
    }
    drawPlays.push(...otherWords.values());
    drawPlays.sort((a, b) => b.score - a.score || b.probability - a.probability);
  }
  const candidates = selectRoutesToScore(uniqueCandidates);
  const bingoMonitoring = makeBingoMonitor(uniqueCandidates);
  const branches: ForesightScenario[] = [];
  for (const candidate of candidates) {
    const futureMove = scoreWithDraw(
      candidate.move,
      leave,
      candidate.draw,
      grid,
    );
    if (!futureMove) continue;
    const expectedFutureScore = futureMove.score * candidate.pathProbability;
    branches.push({
      currentMove,
      futureMove,
      favorableTiles: candidate.draw,
      missingLetters: candidate.missingLetters,
      requiredDrawCount: candidate.missingLetters.length,
      drawPathProbability: candidate.pathProbability,
      refillCount: actualDrawCount,
      drawProbability: candidate.probability,
      probabilityStatus: "calculated",
      expectedFutureScore,
      rankingScore: currentMove.score + expectedFutureScore,
      projectedScore: currentMove.score + futureMove.score,
      bingoMonitoring,
      interveningResponse,
      responseStatus: interveningResponse ? "provided" : "not-modeled",
      reason: candidate.draw.length
        ? `Score ${currentMove.score} now; draw ${candidate.draw.join(", ")} ` +
          `among ${actualDrawCount} refill tiles enables ${futureMove.word} next.`
        : `Score ${currentMove.score} now; ${futureMove.word} is available next using the leave already on the rack.`,
    });
  }
  return selectVisibleBranches(
    groupDrawOptionsByPlacement(branches),
    currentMove,
  );
}
