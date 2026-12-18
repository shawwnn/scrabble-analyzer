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
  const missingCounts = new Map<string, number>();
  for (const letter of missing) missingCounts.set(letter, (missingCounts.get(letter) ?? 0) + 1);
  let rackBlanks = blanks;
  let bagBlanks = bagCounts.get("?") ?? 0;
  const exactNeeds: Array<[string, number]> = [];
  for (const [letter, count] of missingCounts) {
    const exact = Math.min(count, bagCounts.get(letter) ?? 0);
    const unavailable = count - exact;
    const rackUsed = Math.min(unavailable, rackBlanks);
    rackBlanks -= rackUsed;
    bagBlanks -= unavailable - rackUsed;
    if (bagBlanks < 0) return null;
    exactNeeds.push([letter, exact]);
  }
  const tiles: string[] = [];
  for (const [letter, count] of exactNeeds) {
    const needed = count - Math.min(count, rackBlanks);
    rackBlanks -= count - needed;
    tiles.push(...Array(needed).fill(letter));
  }
  tiles.push(...Array((bagCounts.get("?") ?? 0) - bagBlanks).fill("?"));
  return tiles.length <= limit ? tiles : null;
}

export function findFutureWords(
  dictionary: Dictionary,
  rack: string[],
  sequence: string,
  bag: string[],
  maxBagTiles: number,
): FutureWord[] {
  if (!rackHasExactSequence(rack, sequence)) return [];
  const maxLength = Math.min(12, rack.length + maxBagTiles);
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
