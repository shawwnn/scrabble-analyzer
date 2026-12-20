import type { TrieNode } from "./dictionary.js";

// Fixed letters are strings. Empty squares carry their legal perpendicular letter mask.
export function canFillLane(lane: (string | number)[], root: TrieNode, pool: Map<string, number>) {
  function visit(node: TrieNode, index: number): boolean {
    if (index === lane.length) return node.terminal;
    const square = lane[index];
    if (typeof square === "string") {
      const next = node.children.get(square);
      return !!next && visit(next, index + 1);
    }
    for (const [letter, next] of node.children) {
      if (!(square & (1 << (letter.charCodeAt(0) - 65)))) continue;
      const tile = pool.get(letter) ? letter : "?";
      const count = pool.get(tile);
      if (!count) continue;
      pool.set(tile, count - 1);
      const found = visit(next, index + 1);
      pool.set(tile, count);
      if (found) return true;
    }
    return false;
  }
  return visit(root, 0);
}
