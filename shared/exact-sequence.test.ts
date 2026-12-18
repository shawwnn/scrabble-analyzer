import { describe, expect, it } from "vitest";
import type { Move } from "./api";
import { moveMatchesExactSequence, rackHasExactSequence } from "./exact-sequence";

function placement(word: string, placedIndices: number[], blanks: number[] = []): Move {
  const tiles = placedIndices.map((index) => ({
    row: 7,
    col: index,
    letter: word[index],
    ...(blanks.includes(index) ? { blank: true } : {}),
  }));
  return {
    word, wordLength: word.length, row: 7, col: 0, direction: "horizontal",
    firstTile: tiles[0] ?? null, tiles, rackTilesUsed: tiles.length,
    leftoverRack: [], hooks: [], boardTilesUsed: [], bingo: false,
    bingoBonus: 0, score: 0, crosswords: [],
  };
}

describe("exact sequence placement matching", () => {
  it("reserves repeated exact rack letters without using blanks", () => {
    expect(rackHasExactSequence([..."JOINERS"], "JO")).toBe(true);
    expect(rackHasExactSequence(["J", "?"], "JO")).toBe(false);
    expect(rackHasExactSequence(["J", "O"], "JOO")).toBe(false);
  });

  it("requires a contiguous sequence placed from the rack", () => {
    expect(moveMatchesExactSequence(placement("JOINERS", [0, 1, 2, 3, 4, 5, 6]), "JO", 0)).toBe(true);
    expect(moveMatchesExactSequence(placement("JXO", [0, 1, 2]), "JO", 0)).toBe(false);
    expect(moveMatchesExactSequence(placement("JO", [1]), "JO", 1)).toBe(false);
    expect(moveMatchesExactSequence(placement("JO", [0, 1], [1]), "JO", 0)).toBe(false);
  });

  it("counts only board letters in the main word toward the star budget", () => {
    const eight = placement("JOINERSA", [0, 1, 2, 3, 4, 5, 6]);
    expect(moveMatchesExactSequence(eight, "JO", 0)).toBe(false);
    expect(moveMatchesExactSequence(eight, "JO", 1)).toBe(true);
    const nine = placement("XJOINERSA", [1, 2, 3, 4, 5, 6, 7]);
    expect(moveMatchesExactSequence(nine, "JO", 1)).toBe(false);
    expect(moveMatchesExactSequence(nine, "JO", 2)).toBe(true);
  });

  it("accepts a later rack-supplied occurrence", () => {
    expect(moveMatchesExactSequence(placement("JOJO", [2, 3]), "JO", 2)).toBe(true);
  });
});
