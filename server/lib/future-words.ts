import type { FutureWord } from "../../shared/api.js";
import { rackHasExactSequence } from "../../shared/exact-sequence.js";
import type { Dictionary, TrieNode } from "./dictionary.js";

function requiredBagTiles(word: string, sequence: string, rack: string[], bag: string[], limit: number): string[] | null {
  const available = new Map<string, number>();
  for (const tile of rack) available.set(tile, (available.get(tile) ?? 0) + 1);
  for (const letter of sequence) available.set(letter, (available.get(letter) ?? 0) - 1);
  const remaining = word.replace(sequence, "");
  const missing: string[] = [];
  for (const letter of remaining) {
    if ((available.get(letter) ?? 0) > 0) available.set(letter, available.get(letter)! - 1);
    else missing.push(letter);
  }
  const blanks = available.get("?") ?? 0;
  if (missing.length > blanks + limit) return null;
  const bagCounts = new Map<string, number>();
  for (const tile of bag) bagCounts.set(tile, (bagCounts.get(tile) ?? 0) + 1);
  let best: string[] | null = null;
  const assign = (index: number, rackBlanks: number, tiles: string[]) => {
    if (tiles.length > limit || (best && tiles.length >= best.length)) return;
    if (index === missing.length) { best = tiles; return; }
    if (rackBlanks > 0) assign(index + 1, rackBlanks - 1, tiles);
    for (const tile of [missing[index], "?"]) {
      if ((bagCounts.get(tile) ?? 0) === 0) continue;
      bagCounts.set(tile, bagCounts.get(tile)! - 1);
      assign(index + 1, rackBlanks, [...tiles, tile]);
      bagCounts.set(tile, bagCounts.get(tile)! + 1);
    }
  };
  assign(0, blanks, []);
  return best;
}

export function findFutureWords(
  dictionary: Dictionary,
  rack: string[],
  sequence: string,
  bag: string[],
  maxBagTiles: number,
): FutureWord[] {
  if (!rackHasExactSequence(rack, sequence)) return [];
  const maxLength = Math.min(9, rack.length + maxBagTiles);
  const results: FutureWord[] = [];
  const visit = (node: TrieNode, word: string) => {
    if (node.terminal && word.includes(sequence)) {
      const bagTiles = requiredBagTiles(word, sequence, rack, bag, maxBagTiles);
      if (bagTiles) results.push({ word, bagTiles });
    }
    if (word.length === maxLength) return;
    for (const [letter, child] of node.children) visit(child, word + letter);
  };
  visit(dictionary.root, "");
  return results;
}
