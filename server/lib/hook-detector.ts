import type { BingoHookLine } from "../../shared/hook-detector.js";
import { BOARD_SIZE, inBounds, type Grid } from "./board.js";
import type { Dictionary, TrieNode } from "./dictionary.js";
import { computeCrossMasks } from "./movegen.js";
import { RACK_SIZE } from "./score.js";

type Square = { row: number; col: number };

function exampleForLine(
  squares: Square[],
  grid: Grid,
  masks: number[][],
  root: TrieNode,
): string | null {
  function visit(index: number, node: TrieNode, word: string): string | null {
    if (index === squares.length) return node.terminal ? word : null;
    const { row, col } = squares[index];
    const fixed = grid[row][col];
    if (fixed) {
      const child = node.children.get(fixed.letter);
      return child ? visit(index + 1, child, word + fixed.letter) : null;
    }
    for (const [letter, child] of node.children) {
      if (!(masks[row][col] & (1 << (letter.charCodeAt(0) - 65)))) continue;
      const result = visit(index + 1, child, word + letter);
      if (result) return result;
    }
    return null;
  }
  return visit(0, root, "");
}

/**
 * Find straight main-word lines that use exactly seven new tiles and at least
 * one existing tile. A parallel-only connection never qualifies. The example
 * checks both the main dictionary word and every perpendicular cross-word.
 */
export function detectBingoHooks(
  grid: Grid,
  dictionary: Dictionary,
): BingoHookLine[] {
  const lines: BingoHookLine[] = [];
  for (const direction of ["horizontal", "vertical"] as const) {
    const [dr, dc] = direction === "horizontal" ? [0, 1] : [1, 0];
    const masks = computeCrossMasks(grid, dictionary, dc, dr);
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        if (inBounds(row - dr, col - dc) && grid[row - dr][col - dc]) continue;
        const squares: Square[] = [];
        const openSquares: Square[] = [];
        const hooks: BingoHookLine["hooks"] = [];
        for (let r = row, c = col; inBounds(r, c); r += dr, c += dc) {
          const fixed = grid[r][c];
          squares.push({ row: r, col: c });
          if (fixed)
            hooks.push({
              row: r,
              col: c,
              letter: fixed.letter,
              ...(fixed.blank ? { blank: true } : {}),
            });
          else {
            if (!masks[r][c]) break;
            openSquares.push({ row: r, col: c });
          }
          if (openSquares.length > RACK_SIZE) break;
          if (openSquares.length !== RACK_SIZE || !hooks.length) continue;
          if (inBounds(r + dr, c + dc) && grid[r + dr][c + dc]) continue;
          const exampleWord = exampleForLine(
            squares,
            grid,
            masks,
            dictionary.root,
          );
          if (exampleWord) {
            lines.push({
              id: `${direction}:${row},${col}:${r},${c}`,
              direction,
              row,
              col,
              exampleWord,
              hooks: hooks.slice(),
              openSquares: openSquares.slice(),
            });
          }
        }
      }
    }
  }
  return lines;
}
