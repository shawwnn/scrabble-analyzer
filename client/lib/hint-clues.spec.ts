import type { Move } from "@shared/api";
import { expect, it } from "vitest";
import { crosswordClues, premiumClues, locationClues } from "./hint-clues";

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

it("counts a letter premium once and ignores occupied bonuses and the center star", () => {
  expect(premiumClues(play({}), board)).toEqual(["Try multiplying a letter’s value."]);
  expect(premiumClues(play({}), [tile(6, 6), tile(6, 8)])).toEqual([]);
  expect(premiumClues(play({ tiles: board }), [])).toEqual([]);
});

it("a blank can activate a word multiplier but earns no letter bonus", () => {
  const blank = (n: number) => ({ ...tile(n, n), blank: true });
  expect(premiumClues(play({ tiles: [blank(6)] }), board)).toEqual([]);
  expect(premiumClues(play({ tiles: [blank(4)] }), board)).toEqual(["Look for a word multiplier."]);
});

it("requires adjacent tiles on the same side before suggesting a parallel play", () => {
  const move = play({ crosswords: ["CA", "AT"] });
  const general = "Try forming multiple words in one play.";
  expect(crosswordClues(play({}), board)).toEqual([]);
  expect(crosswordClues(move, [tile(7, 6), tile(5, 7)])).toEqual([general]);
  expect(crosswordClues(move, [tile(7, 6), tile(7, 7)])).toEqual([general, "Play alongside an existing word."]);
});

it("recognizes vertical parallel plays but skips separated rack tiles", () => {
  const move = play({ direction: "vertical", crosswords: ["AT", "TO"], tiles: [tile(6, 6), tile(7, 6)] });
  const side = [tile(6, 7), tile(7, 7), tile(8, 7)];
  expect(crosswordClues(move, side)).toHaveLength(2);
  expect(crosswordClues({ ...move, tiles: [tile(6, 6), tile(8, 6)] }, side)).toHaveLength(1);
});
