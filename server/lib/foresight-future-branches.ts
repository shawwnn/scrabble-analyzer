import type { BoardTileInput, Move } from "@shared/api";
import type {
  ForesightBingoMonitoring,
  ForesightScenario,
} from "@shared/foresight";
import { compareMoves, findInvalidBoardWords } from "./analyze.js";
import { buildGrid } from "./board.js";
import type { Dictionary } from "./dictionary.js";
import { generateMoves } from "./movegen.js";
import { favorableDrawProbability } from "./foresight-probability.js";
import { scoreMove } from "./score.js";
import { tilePoints } from "../../shared/tiles.js";

const MAX_ROUTE_CANDIDATES = 96;

type RouteCandidate = {
  move: Move;
  draw: string[];
  probability: number;
  estimate: number;
  directExtension: boolean;
};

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
): string[][] {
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
  return variants;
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
  board: ReadonlyArray<BoardTileInput>,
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

  const { grid, issues } = buildGrid(board as BoardTileInput[]);
  if (issues.length) return null;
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

function extendsCurrentWord(futureWord: string, currentWord: string): boolean {
  return (
    futureWord.length === currentWord.length + 1 &&
    futureWord.includes(currentWord)
  );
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
      right.estimate - left.estimate || compareMoves(left.move, right.move),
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
  const leftMove = left.futureMove;
  const rightMove = right.futureMove;
  if (!leftMove) return false;
  if (!rightMove) return true;
  const leftBlankCount = left.favorableTiles.filter(
    (tile) => tile === "?",
  ).length;
  const rightBlankCount = right.favorableTiles.filter(
    (tile) => tile === "?",
  ).length;
  if (leftBlankCount !== rightBlankCount)
    return leftBlankCount < rightBlankCount;
  if (leftMove.score !== rightMove.score)
    return leftMove.score > rightMove.score;
  return (left.drawProbability ?? 0) > (right.drawProbability ?? 0);
}

function groupDrawOptionsByFutureWord(
  branches: ForesightScenario[],
): ForesightScenario[] {
  const byWord = new Map<string, ForesightScenario[]>();
  for (const branch of branches) {
    const word = branch.futureMove?.word;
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
        probability: option.drawProbability ?? 0,
        futureScore: option.futureMove?.score ?? 0,
      }));
    return { ...primary, ...(alternateDraws.length ? { alternateDraws } : {}) };
  });
}

function selectVisibleBranches(
  branches: ForesightScenario[],
  currentWord: string,
): ForesightScenario[] {
  const selected = new Map<string, ForesightScenario>();
  const directExtensions = branches.filter(
    ({ futureMove }) =>
      futureMove && extendsCurrentWord(futureMove.word, currentWord),
  );
  const guaranteedExtensions = directExtensions.filter(
    (branch) => branch.favorableTiles.length === 0,
  );
  const guaranteedOther = branches
    .filter(
      (branch) =>
        branch.favorableTiles.length === 0 &&
        !directExtensions.includes(branch),
    )
    .sort(
      (left, right) =>
        (right.expectedFutureScore ?? 0) - (left.expectedFutureScore ?? 0),
    );
  const likelyExtensions = directExtensions
    .filter((branch) => branch.favorableTiles.length > 0)
    .sort(
      (left, right) =>
        (right.drawProbability ?? 0) - (left.drawProbability ?? 0) ||
        (right.expectedFutureScore ?? 0) - (left.expectedFutureScore ?? 0),
    );
  const add = (items: ForesightScenario[], limit: number) => {
    let added = 0;
    for (const branch of items) {
      if (added >= limit) break;
      const key = branch.futureMove?.word ?? branch.reason;
      if (selected.has(key)) continue;
      selected.set(key, branch);
      added += 1;
    }
  };
  add(guaranteedExtensions, 2);
  add(guaranteedOther, 2);
  add(likelyExtensions, 6);
  const remainingSlots = Math.max(0, 12 - selected.size);
  add(
    branches
      .slice()
      .sort(
        (left, right) =>
          (right.drawProbability ?? 0) - (left.drawProbability ?? 0) ||
          (right.expectedFutureScore ?? 0) - (left.expectedFutureScore ?? 0),
      ),
    remainingSlots,
  );
  return [...selected.values()]
    .sort(
      (left, right) =>
        (right.drawProbability ?? 0) - (left.drawProbability ?? 0) ||
        (right.expectedFutureScore ?? 0) - (left.expectedFutureScore ?? 0),
    )
    .slice(0, 12);
}

export function findForesightFutureBranches(
  board: ReadonlyArray<BoardTileInput>,
  leave: ReadonlyArray<string>,
  drawCount: number,
  bag: ReadonlyArray<string>,
  dictionary: Dictionary,
  currentMove: Move,
  interveningResponse: Move | null,
): ForesightScenario[] {
  const actualDrawCount = Math.min(drawCount, bag.length);
  if (actualDrawCount === 0) return [];
  const { grid, issues } = buildGrid(board as BoardTileInput[]);
  if (issues.length || findInvalidBoardWords(grid, dictionary).length) return [];
  const futureRack = [...leave, ...Array.from({ length: actualDrawCount }, () => "?")];
  const futureMoves = generateMoves(grid, dictionary, futureRack, {
    leave,
    bag,
    drawCount: actualDrawCount,
  });
  const possible: RouteCandidate[] = [];
  const probabilityCache = new Map<string, number | null>();
  const bagCounts = count(bag);
  for (const move of futureMoves) {
    for (const draw of requirementVariants(move, leave, bagCounts)) {
      if (draw.length > actualDrawCount) continue;
      const probabilityKey = [...draw].sort().join("");
      if (!probabilityCache.has(probabilityKey)) {
        probabilityCache.set(
          probabilityKey,
          favorableDrawProbability(bag, draw, actualDrawCount),
        );
      }
      const probability = probabilityCache.get(probabilityKey) ?? null;
      if (probability === null || probability <= 0) continue;
      possible.push({
        move,
        draw,
        probability,
        estimate: expectedEstimate(move, draw, probability),
        directExtension: extendsCurrentWord(move.word, currentMove.word),
      });
    }
  }

  const uniqueCandidates = uniqueRouteDrawCandidates(possible);
  const candidates = selectRoutesToScore(uniqueCandidates);
  const bingoMonitoring = makeBingoMonitor(uniqueCandidates);
  const branches: ForesightScenario[] = [];
  for (const candidate of candidates) {
    const futureMove = scoreWithDraw(
      candidate.move,
      leave,
      candidate.draw,
      board,
    );
    if (!futureMove) continue;
    const expectedFutureScore = futureMove.score * candidate.probability;
    branches.push({
      currentMove,
      futureMove,
      favorableTiles: candidate.draw,
      refillCount: actualDrawCount,
      drawProbability: candidate.probability,
      probabilityStatus: "calculated",
      expectedFutureScore,
      rankingScore: currentMove.score + expectedFutureScore,
      bingoMonitoring,
      interveningResponse,
      responseStatus: interveningResponse ? "provided" : "not-modeled",
      reason: candidate.draw.length
        ? `Score ${currentMove.score} now; drawing ${candidate.draw.join(", ")} ` +
          `among ${actualDrawCount} refill tiles enables ${futureMove.word} next.`
        : `Score ${currentMove.score} now; ${futureMove.word} is available next using the leave already on the rack.`,
    });
  }
  return selectVisibleBranches(
    groupDrawOptionsByFutureWord(branches),
    currentMove.word,
  );
}
