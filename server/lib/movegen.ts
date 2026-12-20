import type { Direction, Move, MoveHook, PlacedTile } from "@shared/api";
import { BOARD_SIZE, CENTER, inBounds, readRun, type Grid } from "./board.js";
import type { Dictionary, TrieNode } from "./dictionary";
import {
  canSupplyFutureDraw,
  prepareFutureDrawConstraints,
  type FutureDrawConstraints,
  type PreparedFutureDrawConstraints,
} from "./foresight-draw-constraints.js";
import { RACK_SIZE, scoreMove } from "./score.js";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ANY_LETTER = (1 << LETTERS.length) - 1;
const STEPS: Record<Direction, [number, number]> = {
  horizontal: [0, 1],
  vertical: [1, 0],
};

export function generateMoves(
  grid: Grid,
  dictionary: Dictionary,
  rack: string[],
  futureDraw?: FutureDrawConstraints,
): Move[] {
  const constraints = futureDraw ? prepareFutureDrawConstraints(futureDraw) : undefined;
  const rackCounts = Array<number>(LETTERS.length).fill(0);
  let blankCount = 0;
  for (const letter of rack) {
    if (letter === "?") blankCount += 1;
    else rackCounts[LETTERS.indexOf(letter)] += 1;
  }
  const boardHasTiles = grid.some((cells) => cells.some(Boolean));
  const moves: Move[] = [];
  for (const direction of ["horizontal", "vertical"] as const) {
    searchDirection(
      grid, dictionary, rackCounts, blankCount, rack, direction, boardHasTiles, moves, constraints,
    );
  }
  return moves;
}

function searchDirection(
  grid: Grid,
  dictionary: Dictionary,
  rackCounts: number[],
  blankCount: number,
  rack: string[],
  direction: Direction,
  boardHasTiles: boolean,
  moves: Move[],
  futureDraw?: PreparedFutureDrawConstraints,
) {
  const [dr, dc] = STEPS[direction];
  const crossMasks = computeCrossMasks(grid, dictionary, dc, dr);
  const placed: PlacedTile[] = [];
  let startRow = 0;
  let startCol = 0;

  // A future play must reach a fixed tile or cross its neighbor within the available rack.
  function canReachBoard(row: number, col: number) {
    for (let used = 0; used < rack.length && inBounds(row, col); used++, row += dr, col += dc) {
      if (grid[row][col] || grid[row + dc]?.[col + dr] || grid[row - dc]?.[col - dr]) return true;
      if (!crossMasks[row][col]) return false;
    }
    return Boolean(grid[row]?.[col]);
  }

  const recordIfLegal = (word: string) => {
    const coversCenter = placed.some(({ row, col }) => row === CENTER && col === CENTER);
    if (!boardHasTiles && !coversCenter) return;
    if (boardHasTiles && !connectsToBoard(grid, placed, word.length, dr, dc)) return;
    const { score, crosswords, bingoBonus } = scoreMove(grid, placed, direction, startRow, startCol);
    const boardTilesUsed = collectBoardTilesUsed(grid, placed, direction, startRow, startCol, word.length);
    const mainWordKeys = new Set(
      Array.from({ length: word.length }, (_, index) =>
        `${startRow + dr * index},${startCol + dc * index}`,
      ),
    );
    const hooks = boardTilesUsed.filter((tile) => mainWordKeys.has(`${tile.row},${tile.col}`));
    const leftoverRack = rack.slice();
    for (const tile of placed) {
      const index = leftoverRack.indexOf(tile.blank ? "?" : tile.letter);
      if (index >= 0) leftoverRack.splice(index, 1);
    }
    moves.push({
      word,
      wordLength: word.length,
      row: startRow,
      col: startCol,
      direction,
      firstTile: placed[0] ? { ...placed[0] } : null,
      tiles: placed.map((tile) => ({ ...tile })),
      rackTilesUsed: placed.length,
      leftoverRack,
      hooks,
      boardTilesUsed,
      bingo: placed.length === RACK_SIZE,
      bingoBonus,
      score,
      crosswords,
    });
  };

  const extend = (row: number, col: number, node: TrieNode, word: string) => {
    if (inBounds(row, col) && grid[row][col]) {
      const { letter } = grid[row][col];
      const child = node.children.get(letter);
      if (child) extend(row + dr, col + dc, child, word + letter);
      return;
    }
    if (placed.length > 0 && node.terminal && word.length >= 2) recordIfLegal(word);
    if (!inBounds(row, col)) return;
    const mask = crossMasks[row][col];
    for (let i = 0; i < LETTERS.length; i += 1) {
      if ((rackCounts[i] === 0 && blankCount === 0) || (mask & (1 << i)) === 0) continue;
      const letter = LETTERS[i];
      const child = node.children.get(letter);
      if (!child) continue;
      const uses = [
        ...(rackCounts[i] > 0 ? [false] : []),
        ...(blankCount > 0 &&
        // Future scoring reassigns natural tiles first, so avoid duplicate wildcard permutations.
        (!futureDraw || (rackCounts[i] === 0 && canSupplyFutureDraw(placed, letter, futureDraw)))
          ? [true]
          : []),
      ];
      for (const useBlank of uses) {
        if (useBlank) blankCount -= 1;
        else rackCounts[i] -= 1;
        grid[row][col] = { letter, blank: useBlank };
        placed.push({ row, col, letter, ...(useBlank ? { blank: true } : {}) });
        extend(row + dr, col + dc, child, word + letter);
        placed.pop();
        grid[row][col] = null;
        if (useBlank) blankCount += 1;
        else rackCounts[i] += 1;
      }
    }
  };

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if (inBounds(row - dr, col - dc) && grid[row - dr][col - dc]) continue;
      if (futureDraw && boardHasTiles && !canReachBoard(row, col)) continue;
      startRow = row;
      startCol = col;
      extend(row, col, dictionary.root, "");
    }
  }
}

function collectBoardTilesUsed(
  grid: Grid,
  placed: PlacedTile[],
  direction: Direction,
  startRow: number,
  startCol: number,
  wordLength: number,
): MoveHook[] {
  const [dr, dc] = STEPS[direction];
  const placedKeys = new Set(placed.map(({ row, col }) => `${row},${col}`));
  const used = new Map<string, MoveHook>();

  const addExistingTile = (row: number, col: number) => {
    const key = `${row},${col}`;
    const cell = grid[row][col];
    if (cell && !placedKeys.has(key)) used.set(key, { row, col, letter: cell.letter });
  };

  for (let index = 0; index < wordLength; index += 1) {
    addExistingTile(startRow + dr * index, startCol + dc * index);
  }

  const [crossDr, crossDc] = [dc, dr];
  for (const tile of placed) {
    for (const square of readRun(grid, tile.row, tile.col, crossDr, crossDc)) {
      addExistingTile(square.row, square.col);
    }
  }

  return [...used.values()].sort((a, b) => a.row - b.row || a.col - b.col);
}

function connectsToBoard(grid: Grid, placed: PlacedTile[], wordLength: number, dr: number, dc: number): boolean {
  if (wordLength > placed.length) return true;
  return placed.some(({ row, col }) => isOccupied(grid, row + dc, col + dr) || isOccupied(grid, row - dc, col - dr));
}

function isOccupied(grid: Grid, row: number, col: number): boolean {
  return inBounds(row, col) && grid[row][col] !== null;
}

export function computeCrossMasks(grid: Grid, dictionary: Dictionary, pr: number, pc: number): number[][] {
  return grid.map((cells, row) =>
    cells.map((cell, col) => (cell ? 0 : crossMaskAt(grid, dictionary, row, col, pr, pc))),
  );
}

function crossMaskAt(grid: Grid, dictionary: Dictionary, row: number, col: number, pr: number, pc: number): number {
  let before = "";
  for (let r = row - pr, c = col - pc; inBounds(r, c) && grid[r][c]; r -= pr, c -= pc) {
    before = grid[r][c].letter + before;
  }
  let after = "";
  for (let r = row + pr, c = col + pc; inBounds(r, c) && grid[r][c]; r += pr, c += pc) {
    after += grid[r][c].letter;
  }
  if (!before && !after) return ANY_LETTER;
  let mask = 0;
  for (let i = 0; i < LETTERS.length; i += 1) {
    if (dictionary.isWord(before + LETTERS[i] + after)) mask |= 1 << i;
  }
  return mask;
}
