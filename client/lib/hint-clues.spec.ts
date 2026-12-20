import type { Move } from "@shared/api";
import { expect, it } from "vitest";
import { locationClues } from "./hint-clues";

const tile = (row: number, col: number, letter = "A") => ({ row, col, letter });
const board = [tile(7, 7)];
function play(fields: Partial<Move>): Move {
  return {
    word: "CAT", wordLength: 3, score: 5, direction: "horizontal", row: 6, col: 6,
    tiles: [tile(6, 6, "C"), tile(6, 7), tile(6, 8, "T")], rackTilesUsed: 3,
    leftoverRack: [], firstTile: null, hooks: [], boardTilesUsed: [], crosswords: [],
    bingo: false, bingoBonus: 0, ...fields,
  };
}

it("guides by the half containing all new tiles and skips opening geometry", () => {
  expect(locationClues(play({}), board)).toEqual([
    "Explore the upper half of the board.", "Look for a horizontal play.",
  ]);
  expect(locationClues(play({}), [])).toEqual([]);
  const split = play({ tiles: [tile(6, 7), tile(8, 7)], direction: "vertical" });
  expect(locationClues(split, board)).toEqual(["Look for a vertical play."]);
});

it("omits direction when a single tile plays both ways", () => {
  const move = play({ tiles: [tile(8, 7)], crosswords: ["AT"] });
  expect(locationClues(move, board)).toEqual(["Explore the lower half of the board."]);
});
