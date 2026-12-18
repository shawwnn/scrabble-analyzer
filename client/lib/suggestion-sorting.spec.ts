import { describe, expect, it } from "vitest";
import type { Move } from "@shared/api";
import { futureWordSort, nextSuggestionSortState, suggestionSortForTab, sortSuggestionMoves, type SuggestionSortState } from "@/lib/suggestion-sorting";

const move = (word: string, score: number, row = 0): Move => ({
  word, wordLength: word.length, row, col: 0, direction: "horizontal", firstTile: null,
  tiles: [], rackTilesUsed: 0, leftoverRack: [], hooks: [], boardTilesUsed: [], bingo: false,
  bingoBonus: 0, score, crosswords: [],
});

describe("suggestion sorting", () => {
  it("keeps Points available only in Letters / target", () => {
    const points: SuggestionSortState = { mode: "points", direction: "ascending" };
    expect(suggestionSortForTab(points, false)).toEqual(points);
    expect(suggestionSortForTab(points, true)).toEqual({ mode: "letters", direction: "descending" });
    const alphabetical: SuggestionSortState = { mode: "alphabetical", direction: "descending" };
    expect(suggestionSortForTab(alphabetical, true)).toEqual(alphabetical);
  });

  it("uses the shared length and alphabetical controls for future words", () => {
    expect(futureWordSort({ mode: "letters", direction: "ascending" })).toEqual({ sort: "length", direction: "ascending" });
    expect(futureWordSort({ mode: "alphabetical", direction: "descending" })).toEqual({ sort: "alphabetical", direction: "descending" });
    expect(futureWordSort({ mode: "points", direction: "ascending" })).toEqual({ sort: "length", direction: "descending" });
  });
  it("toggles the active mode and resets a newly selected mode", () => {
    const points: SuggestionSortState = { mode: "points", direction: "descending" };
    expect(nextSuggestionSortState(points, "points").direction).toBe("ascending");
    expect(nextSuggestionSortState(points, "alphabetical")).toEqual({ mode: "alphabetical", direction: "ascending" });
  });

  it("sorts alphabetically in both directions", () => {
    const moves = [move("ZEBRA", 1), move("APPLE", 2), move("MANGO", 3)];
    expect(sortSuggestionMoves(moves, { mode: "alphabetical", direction: "ascending" }).map((item) => item.word)).toEqual(["APPLE", "MANGO", "ZEBRA"]);
    expect(sortSuggestionMoves(moves, { mode: "alphabetical", direction: "descending" }).map((item) => item.word)).toEqual(["ZEBRA", "MANGO", "APPLE"]);
  });

  it("reverses points and letters using their active sort", () => {
    const moves = [move("CAT", 8), move("SQUARE", 4), move("DOG", 12)];
    expect(sortSuggestionMoves(moves, { mode: "points", direction: "descending" }).map((item) => item.word)).toEqual(["DOG", "CAT", "SQUARE"]);
    expect(sortSuggestionMoves(moves, { mode: "points", direction: "ascending" }).map((item) => item.word)).toEqual(["SQUARE", "CAT", "DOG"]);
    expect(sortSuggestionMoves(moves, { mode: "letters", direction: "ascending" }).map((item) => item.word)).toEqual(["CAT", "DOG", "SQUARE"]);
  });
});
