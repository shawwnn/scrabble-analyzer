import type { Move } from "@shared/api";
import { expect, it } from "vitest";
import {
  advanceHint, buildHintClues, crosswordClues, hookClues, locationClues, premiumClues, sequenceClues,
  tileBonusClues, wordClues,
} from "./hint-clues";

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
  expect(premiumClues(play({}), board)).toEqual(["Can you reach a double letter?"]);
  expect(premiumClues(play({}), [tile(6, 6), tile(6, 8)])).toEqual([]);
  expect(premiumClues(play({ tiles: board }), [])).toEqual([]);
});

it("a blank can activate a word multiplier but earns no letter bonus", () => {
  const blank = (n: number) => ({ ...tile(n, n), blank: true });
  expect(premiumClues(play({ tiles: [blank(6)] }), board)).toEqual([]);
  expect(premiumClues(play({ tiles: [blank(4)] }), board)).toEqual(["Can you reach a double word?"]);
});

it("requires adjacent tiles on the same side before suggesting a parallel play", () => {
  const move = play({ crosswords: ["CA", "AT"] });
  const general = "Can you form 3 words at once?";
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

it("detects front, back and perpendicular extensions", () => {
  const existing = [tile(7, 7), tile(7, 8, "T")];
  const clue = ["Can you extend a word at the front?"];
  expect(hookClues(play({ tiles: [tile(7, 6, "C")] }), existing)).toEqual(clue);
  expect(hookClues(play({ tiles: [tile(7, 9, "E")] }), existing)).toEqual([
    "Can you extend a word at the end?",
  ]);
  const down = [tile(7, 7), tile(8, 7, "T")];
  expect(hookClues(play({ tiles: [tile(6, 7, "C")], crosswords: ["CAT"] }), down)).toEqual(clue);
});

it("does not treat a crossing or a corner as an existing word extension", () => {
  const crossing = play({ tiles: [tile(7, 6), tile(7, 8)], hooks: board });
  expect(hookClues(crossing, [tile(7, 7), tile(8, 7)])).toEqual([]);
});

it("counts the full word and suggests a high-value played letter, excluding blanks and board letters", () => {
  const tiles = [{ ...tile(6, 6, "Z"), blank: true }, tile(6, 7, "I"), tile(6, 8, "P")];
  const move = play({ word: "ZIPS", wordLength: 4, tiles, leftoverRack: ["X"] });
  expect(wordClues(move)).toEqual(["Think of a 4-letter word.", "Consider using your P."]);
  expect(wordClues({ ...move, tiles: tiles.slice(0, 1) })).toEqual(["Think of a 4-letter word."]);
});

it("skips short word spoilers and never infers a bingo from an empty rack", () => {
  expect(wordClues(play({}))).toEqual([]);
  expect(wordClues(play({ word: "CATS", wordLength: 4 }))).toEqual(["Think of a 4-letter word."]);
});

it("does not repeat a seven-tile bingo as a length hint", () => {
  const bingo = play({ word: "TRAINER", wordLength: 7, rackTilesUsed: 7, bingo: true });
  expect(wordClues(bingo)).toEqual(["Can you use all seven tiles?"]);
});

it("prefers shared clues and keeps a common placement across tiers", () => {
  const candidates = [
    [["hook"], ["left"], ["K"]],
    [["cross", "premium"], ["right"], ["Z"]],
    [["cross"], ["left"], ["K"]],
  ];
  expect(sequenceClues(candidates)).toEqual(["cross", "right", "Z"]);
});

it("combines compatible clues only once and handles empty tiers", () => {
  expect(sequenceClues([[[], ["left", "left"], ["left", "K"]]])).toEqual(["left", "K"]);
  expect(sequenceClues([])).toEqual([]);
});

it("starts with a shared region before a premium that only one play covers", () => {
  const first = play({});
  const second = play({ tiles: [tile(4, 7), tile(5, 7)], direction: "vertical" });
  const candidates = [{ move: first }, { move: second }];
  const clues = buildHintClues(board, candidates);
  expect(clues[0]).toBe("Explore the upper half of the board.");
  expect(clues).toContain("Can you reach a double letter?");
  expect(clues).not.toContain("Look for a vertical play.");
  expect(buildHintClues(board, candidates)).toEqual(clues);
});

it("puts tactics before specific word details", () => {
  const move = play({ word: "CATS", wordLength: 4, crosswords: ["AT"], tiles: [tile(7, 8)] });
  const clues = buildHintClues(board, [{ move }]);
  expect(clues[0]).toBe("Can you form 2 words at once?");
  expect(clues[clues.length - 1]).toBe("Think of a 4-letter word.");
});

it("unlocks at most four clues and repeats the recap without advancing", () => {
  const clues = sequenceClues([[["one"], ["two"], ["three"], ["four"], ["five"]]]);
  expect(clues).toEqual(["one", "two", "three", "four"]);
  expect(advanceHint(clues, 0)).toEqual({ unlocked: 1, messages: ["one"] });
  expect(advanceHint(clues, 3)).toEqual({ unlocked: 4, messages: ["four"] });
  const recap = advanceHint(clues, 4);
  expect(recap).toEqual({ unlocked: 4, messages: clues });
  expect(advanceHint(clues, recap.unlocked)).toEqual(recap);
});

it("recaps two useful hints on the third tap", () => {
  const clues = ["first", "second"];
  expect(advanceHint(clues, 2)).toEqual({ unlocked: 2, messages: clues });
});

it("does not invent a clue for an empty result", () => {
  expect(advanceHint(buildHintClues(board, []), 0)).toEqual({ unlocked: 0, messages: [] });
});

it("excludes clue text that spells any candidate, even one outside the current placement", () => {
  const first = play({ word: "PLAY", wordLength: 4 });
  const second = play({ word: "WORD", wordLength: 4, direction: "vertical" });
  const clues = buildHintClues(board, [{ move: first }, { move: second }]);
  expect(clues).toContain("Explore the upper half of the board.");
  expect(clues.join(" ")).not.toMatch(/\b(play|word)\b/i);
});

it("stops without giving away the only answer when all clues would expose it", () => {
  const only = play({ word: "WORD", wordLength: 4, tiles: [tile(7, 6), tile(7, 7), tile(7, 8), tile(7, 9)] });
  expect(buildHintClues([], [{ move: only }])).toEqual([]);
});

it("labels a clue only when all compatible results share an exclusive dictionary", () => {
  const tiles = [..."CATS"].map((letter, i) => tile(7, 6 + i, letter));
  const move = play({ word: "CATS", wordLength: 4, tiles });
  const exclusive = { move, label: "CSW2024 only" };
  expect(buildHintClues([], [exclusive])).toEqual(["Think of a 4-letter word. · CSW2024 only"]);
  const shared = { move: { ...move, word: "CAST" }, label: null };
  expect(buildHintClues([], [exclusive, shared])).toEqual(["Think of a 4-letter word."]);
  expect(buildHintClues([], [shared])).toEqual(["Think of a 4-letter word."]);
});

it("distinguishes triple bonuses and counts the main word once", () => {
  const move = play({ tiles: [tile(0, 0), tile(1, 5)], crosswords: ["AT", "IN", "TO"] });
  expect(premiumClues(move, board)).toEqual(["Can you reach a triple word?", "Can you reach a triple letter?"]);
  expect(crosswordClues(move, board)[0]).toBe("Can you form 4 words at once?");
});

it("leaves room for a bingo even when the board supports four tactics", () => {
  const move = play({
    word: "JOINERS", wordLength: 7, bingo: true, crosswords: ["AT", "IN"],
    tiles: [..."JOINERS"].map((letter, i) => tile(6, 3 + i, letter)),
  });
  const clues = buildHintClues([tile(7, 6), tile(7, 7)], [{ move }]);
  expect(clues).toEqual([
    "Can you form 3 words at once?", "Play alongside an existing word.", "Can you use all seven tiles?",
    "Can you double your N?",
  ]);
});

it("only names real rack tiles on unused letter bonuses and protects short answers", () => {
  const tiles = [tile(1, 5, "J"), { ...tile(6, 6, "X"), blank: true }, tile(8, 8, "Z")];
  const move = play({ word: "JAZZ", wordLength: 4, tiles });
  expect(tileBonusClues(move, [tiles[2]])).toEqual(["Can you triple your J?"]);
  expect(tileBonusClues(play({ tiles }), [])).toEqual([]);
  expect(tileBonusClues({ ...move, tiles: [tiles[0]] }, [])).toEqual([]);
});
