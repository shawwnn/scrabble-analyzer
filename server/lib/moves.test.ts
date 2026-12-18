import { describe, expect, it } from "vitest";
import type { BoardTileInput, Move } from "@shared/api";
import { analyzeBoard, filterMoves, groupMovesByWord, rankWordGroups, selectBestMove } from "./analyze";
import { buildGrid } from "./board";
import { createDictionary, loadDictionary } from "./dictionary";
import { generateMoves } from "./movegen";

function place(word: string, row: number, col: number, horizontal: boolean): BoardTileInput[] {
  return [...word].map((letter, index) => ({
    row: horizontal ? row : row + index,
    col: horizontal ? col + index : col,
    letter,
  }));
}

function move(overrides: Partial<Move>): Move {
  return {
    word: "AB",
    wordLength: 2,
    row: 7,
    col: 7,
    direction: "horizontal",
    firstTile: null,
    tiles: [],
    rackTilesUsed: 0,
    leftoverRack: [],
    hooks: [],
    boardTilesUsed: [],
    bingo: false,
    bingoBonus: 0,
    score: 0,
    crosswords: [],
    ...overrides,
  };
}

describe("ordinary move detection", () => {
  it("pages every matching exact-sequence word after generating legal moves", () => {
    const letters = [..."INERS"];
    const words = letters.flatMap((a) => letters.flatMap((b) =>
      letters.filter((c) => c !== a && c !== b && a !== b).map((c) => `JO${a}${b}${c}`),
    ));
    const dictionary = createDictionary(words);
    const options = { mode: "summary" as const, filter: { sequence: "JO", extraBoardLetters: 0 } };
    const first = analyzeBoard([], [..."JOINERS"], dictionary, options);
    const second = analyzeBoard([], [..."JOINERS"], dictionary, { ...options, groupOffset: 50 });
    expect(first.totalWordGroups).toBe(60);
    expect(first.groups).toHaveLength(50);
    expect(second.groups).toHaveLength(10);
    expect(new Set([...first.groups, ...second.groups].map((group) => group.word)).size).toBe(60);

    const alphabetical = { ...options, groupSort: { mode: "alphabetical" as const, direction: "ascending" as const } };
    const aToZ = [
      ...analyzeBoard([], [..."JOINERS"], dictionary, alphabetical).groups,
      ...analyzeBoard([], [..."JOINERS"], dictionary, { ...alphabetical, groupOffset: 50 }).groups,
    ].map((group) => group.word);
    expect(aToZ).toEqual([...aToZ].sort());
  });

  it("sorts exact-sequence lengths across all matching words", () => {
    const result = analyzeBoard([], [..."JOINERS"], createDictionary(["JO", "JOINS", "JOINERS"]), {
      mode: "summary",
      filter: { sequence: "JO", extraBoardLetters: 0 },
      groupSort: { mode: "letters", direction: "descending" },
    });
    expect(result.groups.map((group) => group.word)).toEqual(["JOINERS", "JOINS", "JO"]);
  });

  it("uses every existing board letter as a fixed hook without overwriting the board", () => {
    const board = place("IRONE", 7, 3, true);
    const dictionary = createDictionary(["IRONE", "FIB", "RIB", "OBI", "NIB", "DICE"]);
    const { grid } = buildGrid(board);
    const moves = generateMoves(grid, dictionary, [..."VIBCIDF"]);

    for (const letter of ["I", "R", "O", "N", "E"]) {
      expect(moves.some((move) => move.hooks.some((hook) => hook.letter === letter))).toBe(true);
    }

    expect(moves.some((move) => move.word === "DICE" && move.hooks.some((hook) => hook.letter === "E"))).toBe(true);
    expect(moves.find((move) => move.word === "DICE")?.boardTilesUsed).toEqual([{ row: 7, col: 7, letter: "E" }]);
    expect(moves.every((move) => move.tiles.every(({ row, col }) => !board.some((tile) => tile.row === row && tile.col === col)))).toBe(true);
  });

  it("analyzes the IRONE board position with the VIBCIDF rack", () => {
    const board = place("IRONE", 7, 3, true);
    const { issues, suggestions } = analyzeBoard(board, [..."VIBCIDF"], loadDictionary("CSW2024"));

    expect(issues).toEqual([]);
    expect(suggestions.length).toBeGreaterThan(0);
    for (const letter of ["I", "R", "O", "N", "E"]) {
      expect(suggestions.some((move) => move.hooks.some((hook) => hook.letter === letter))).toBe(true);
    }
    expect(suggestions.every((move) => move.tiles.every(({ row, col }) => !board.some((tile) => tile.row === row && tile.col === col)))).toBe(true);
  });

  it("finds VIRID by using the existing R hook", () => {
    const board = place("IRONE", 7, 3, true);
    const dictionary = loadDictionary("CSW2024");
    const { suggestions } = analyzeBoard(board, [..."VIBCIDF"], dictionary, { limitPerWordLength: 1000 });
    const virid = suggestions.find((move) => move.word === "VIRID" && move.direction === "vertical" && move.hooks.some((hook) => hook.letter === "R"));

    expect(virid).toMatchObject({ word: "VIRID", score: 9, rackTilesUsed: 4, row: 5, col: 4 });
    const defaultSuggestions = analyzeBoard(board, [..."VIBCIDF"], dictionary).suggestions;
    expect(defaultSuggestions.some((move) => move.word === "VIRID" && move.hooks.some((hook) => hook.letter === "R"))).toBe(true);
  });

  it("bounds occupied-board suggestions while retaining hook coverage", () => {
    const board = place("IRONE", 7, 3, true);
    const { suggestions } = analyzeBoard(board, [..."VIBCIDF"], loadDictionary("CSW2024"));
    const counts = suggestions.reduce<Record<number, number>>((result, move) => ({
      ...result,
      [move.wordLength]: (result[move.wordLength] ?? 0) + 1,
    }), {});

    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(25);
    expect(suggestions.some((move) => move.word === "VIRID" && move.hooks.some((hook) => hook.letter === "R"))).toBe(true);
  });

  it("can continue analysis with a warning for a board word missing from the dictionary", () => {
    const board = place("IRONE", 7, 3, true);
    const result = analyzeBoard(board, ["D", "I", "C"], createDictionary(["DICE"]), { allowInvalidBoardWords: true });

    expect(result.issues).toEqual([]);
    expect(result.warnings).toEqual(["\"IRONE\" on the board is not in the word list."]);
  });

  it("falls back to the best play of six or fewer tiles when no bingo exists", () => {
    // Every CAT placement covering the center scores 10. The vertical play starting at row 5 has the lowest row.
    const { recommendation } = analyzeBoard([], ["C", "A", "T", "X", "Y", "Z", "Q"], createDictionary(["CAT"]));
    expect(recommendation).toMatchObject({
      word: "CAT",
      direction: "vertical",
      row: 5,
      col: 7,
      bingo: false,
      bingoBonus: 0,
      score: 10,
    });
    expect(recommendation.tiles).toHaveLength(3);
  });

  it("does not treat a five-tile play as a bingo", () => {
    const { recommendation } = analyzeBoard([], ["P", "A", "I", "N", "T", "E", "R"], createDictionary(["PAINT"]));
    expect(recommendation.word).toBe("PAINT");
    expect(recommendation.tiles).toHaveLength(5);
    expect(recommendation.bingo).toBe(false);
  });

  it("returns move metadata for the results table", () => {
    const { suggestions } = analyzeBoard([], ["C", "A", "T", "X", "Y", "Z", "Q"], createDictionary(["CAT"]));
    const move = suggestions[0];
    expect(move).toMatchObject({ word: "CAT", wordLength: 3, rackTilesUsed: 3, leftoverRack: ["X", "Y", "Z", "Q"], hooks: [] });
    expect(move.firstTile).toMatchObject({ letter: "C" });
  });

  it("uses blank rack tiles as zero-point represented letters", () => {
    const { suggestions } = analyzeBoard([], ["?", "A"], createDictionary(["QA"]));
    const blankMove = suggestions.find((move) => move.word === "QA" && move.tiles.some((tile) => tile.blank));
    expect(blankMove).toBeDefined();
    expect(blankMove?.tiles.find((tile) => tile.blank)?.letter).toBe("Q");
    expect(blankMove?.leftoverRack).toEqual([]);
  });

  it("returns no recommendation when no legal play exists", () => {
    const { issues, recommendation, suggestions } = analyzeBoard([], ["Q"], createDictionary(["CAT"]));
    expect(issues).toEqual([]);
    expect(recommendation).toBeNull();
    expect(suggestions).toEqual([]);
  });

  it("groups suggestions by word length and caps each group at five", () => {
    const dictionary = createDictionary(["PAINTER", "PAINT", "PAIN", "PAIR", "PINE", "PANT", "PATE"]);
    const { recommendation, suggestions } = analyzeBoard([], ["P", "A", "I", "N", "T", "E", "R"], dictionary);
    expect(suggestions[0]).toMatchObject({ word: "PAINTER", bingo: true });
    expect(suggestions[0]).toMatchObject({ word: recommendation.word, row: recommendation.row, col: recommendation.col });
    const counts = suggestions.reduce<Record<number, number>>((result, move) => ({ ...result, [move.wordLength]: (result[move.wordLength] ?? 0) + 1 }), {});
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(5);
    expect(suggestions.map((move) => move.wordLength)).toEqual([...suggestions].map((move) => move.wordLength).sort((a, b) => b - a));
  });

  it("rejects placements whose crossword is not a word", () => {
    // O directly below A would form "AO", which is not in the list, so no play may put O at (8, 6).
    const dictionary = createDictionary(["AT", "TO", "AI", "OI"]);
    const grid = buildGrid(place("AT", 7, 6, true)).grid;
    const moves = generateMoves(grid, dictionary, ["O", "I"]);
    expect(moves.some((play) => play.tiles.some(({ row, col, letter }) => row === 8 && col === 6 && letter === "O"))).toBe(false);
    const parallelPlay = moves.find((play) => play.word === "OI" && play.direction === "horizontal" && play.row === 8 && play.col === 7);
    expect(parallelPlay).toBeDefined();
    expect(parallelPlay?.boardTilesUsed).toEqual([{ row: 7, col: 7, letter: "T" }]);
  });
});

describe("move selection", () => {
  it("ranks a higher score above a lower-scoring bingo", () => {
    const best = selectBestMove([
      move({ word: "QUIZ", score: 90, tiles: [{ row: 7, col: 7, letter: "Q" }] }),
      move({ word: "PAINTER", score: 60, bingo: true, bingoBonus: 50, tiles: Array(7).fill({ row: 7, col: 7, letter: "P" }) }),
    ]);
    expect(best.word).toBe("QUIZ");
  });

  it("breaks equal scores by lower row, then lower column, then horizontal before vertical, then alphabetical word", () => {
    expect(selectBestMove([
      move({ word: "AAA", row: 5, col: 7, direction: "horizontal", score: 30 }),
      move({ word: "BBB", row: 4, col: 9, direction: "vertical", score: 30 }),
    ])).toMatchObject({ word: "BBB" });

    expect(selectBestMove([
      move({ word: "AAA", row: 5, col: 7, direction: "vertical", score: 30 }),
      move({ word: "BBB", row: 5, col: 7, direction: "horizontal", score: 30 }),
    ])).toMatchObject({ word: "BBB" });

    expect(selectBestMove([
      move({ word: "ZAG", row: 5, col: 7, direction: "horizontal", score: 30 }),
      move({ word: "CAT", row: 5, col: 7, direction: "horizontal", score: 30 }),
    ])).toMatchObject({ word: "CAT" });
  });
});

describe("word-group summaries", () => {
  it("keeps one best placement and counts every placement for a word", () => {
    const groups = groupMovesByWord([
      move({ word: "CAT", score: 12, row: 7 }),
      move({ word: "CAT", score: 20, row: 6 }),
      move({ word: "DOG", score: 15, row: 5 }),
    ]);
    const ranked = rankWordGroups(groups);

    expect(ranked.map((group) => group.word)).toEqual(["CAT", "DOG"]);
    expect(ranked[0]).toMatchObject({ word: "CAT", placementCount: 2, bestMove: { score: 20, row: 6 } });
  });

  it("returns top word groups in summary mode", () => {
    const result = analyzeBoard([], [..."CATXYZQ"], createDictionary(["CAT"]), { mode: "summary" });

    expect(result.groups[0].word).toBe("CAT");
    expect(result.groups[0].placementCount).toBeGreaterThan(1);
    expect(result.suggestions).toEqual([result.groups[0].bestMove]);
    expect(result.totalWordGroups).toBe(1);
  });

  it("preserves canonical ranks when a summary filter is active", () => {
    const dictionary = createDictionary(["CAT", "DOG"]);
    const result = analyzeBoard([], [..."CATDOG"], dictionary, {
      mode: "summary",
      filter: { contains: "D" },
    });

    expect(result.groups).toHaveLength(1);
    expect(result.groups[0]).toMatchObject({ word: "DOG", rank: 2 });
  });

  it("uses the filtered candidates for the recommendation", () => {
    const dictionary = createDictionary(["QRS", "AAA"]);
    const result = analyzeBoard([], [..."QRSAAA"], dictionary, {
      mode: "summary",
      filter: { contains: "RS", exclude: true },
    });

    expect(result.recommendation?.word).toBe("AAA");
    expect(result.groups.map((group) => group.word)).toEqual(["AAA"]);
  });

  it("matches all filter letters in any order for a summary filter", () => {
    const moves = [
      move({ word: "JOINERS" }),
      move({ word: "ESR" }),
      move({ word: "SRE" }),
      move({ word: "SER" }),
      move({ word: "JOINER" }),
      move({ word: "TILE" }),
    ];

    expect(filterMoves(moves, { contains: "ERS" }).map((item) => item.word))
      .toEqual(["JOINERS", "ESR", "SRE", "SER"]);
    expect(filterMoves(moves, { contains: "ERS", exclude: true }).map((item) => item.word))
      .toEqual([]);

    expect(filterMoves([
      move({ word: "ANNAS" }),
      move({ word: "NAIAN" }),
    ], { contains: "SR", exclude: true }).map((item) => item.word))
      .toEqual(["NAIAN"]);
  });

  it("matches blank-tile filters using move tile metadata", () => {
    const blankMove = move({
      word: "QA",
      tiles: [{ row: 7, col: 7, letter: "Q", blank: true }],
    });
    const regularMove = move({
      word: "QA",
      tiles: [{ row: 7, col: 7, letter: "Q" }],
    });

    expect(filterMoves([blankMove, regularMove], { contains: "?" })).toEqual([blankMove]);
    expect(filterMoves([blankMove, regularMove], { contains: "?", coordinate: "H8" })).toEqual([blankMove]);
  });
});
