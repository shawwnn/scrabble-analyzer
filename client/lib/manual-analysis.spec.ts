import { describe, expect, it } from "vitest";
import type { AnalyzeResponse, Move } from "@shared/api";
import { manualPositionKey, manualPreviewPosition } from "./manual-analysis";

const move: Move = {
  word: "AT",
  wordLength: 2,
  row: 7,
  col: 7,
  direction: "horizontal",
  firstTile: { row: 7, col: 8, letter: "T", blank: true },
  tiles: [{ row: 7, col: 8, letter: "T", blank: true }],
  rackTilesUsed: 1,
  leftoverRack: ["E"],
  hooks: [],
  boardTilesUsed: [],
  bingo: false,
  bingoBonus: 0,
  score: 2,
  crosswords: [],
};
const data: AnalyzeResponse = {
  mode: "summary",
  dictionary: "CSW2024",
  board: [{ row: 7, col: 7, letter: "A" }],
  rack: ["?", "E"],
  recommendation: null,
  suggestions: [move],
  groups: [],
  comparisons: [],
  totalWordGroups: 1,
  totalPlacements: 2,
  suggestionCountsByLength: { 2: 1 },
};

describe("manual placement projection", () => {
  it("replaces the previous placement without changing the analyzed position", () => {
    const first = manualPreviewPosition(data, move);
    const next = manualPreviewPosition(data, {
      ...move,
      tiles: [{ row: 8, col: 7, letter: "T", blank: true }],
    });
    expect(first.board["7,8"]).toMatchObject({
      letter: "T",
      points: 0,
      wildcard: true,
    });
    expect(next.board["7,8"]).toBeUndefined();
    expect(next.board["8,7"]).toMatchObject({
      letter: "T",
      points: 0,
      wildcard: true,
    });
    expect(next.board["7,7"].letter).toBe("A");
    expect(next.rack).toBe("E");
    expect(data.board).toEqual([{ row: 7, col: 7, letter: "A" }]);
    expect(data.rack).toEqual(["?", "E"]);
  });

  it("clearing restores the full rack including the blank", () => {
    expect(manualPreviewPosition(data, null)).toEqual({
      board: { "7,7": { letter: "A", points: 1 } },
      rack: "?E",
    });
  });

  it("previews only the supporting move and keeps its real rack leave", () => {
    const ivyMove: Move = {
      ...move,
      word: "IVY",
      wordLength: 3,
      row: 0,
      col: 0,
      direction: "vertical",
      firstTile: { row: 0, col: 0, letter: "I" },
      tiles: [
        { row: 0, col: 0, letter: "I" },
        { row: 1, col: 0, letter: "V" },
        { row: 2, col: 0, letter: "Y" },
      ],
      rackTilesUsed: 3,
      leftoverRack: ["L", "B", "T", "R"],
    };
    const position = {
      ...data,
      board: [],
      rack: ["L", "B", "T", "R", "Y", "V", "I"],
    };

    expect(manualPreviewPosition(position, ivyMove)).toEqual({
      board: {
        "0,0": { letter: "I", points: 1 },
        "1,0": { letter: "V", points: 4 },
        "2,0": { letter: "Y", points: 4 },
      },
      rack: "LBTR",
    });
  });

  it("ignores rack order but invalidates for board, rack, and blank changes", () => {
    const board = { "7,7": { letter: "A", points: 1 } };
    const key = manualPositionKey(board, "?E");
    expect(manualPositionKey(board, "E?")).toBe(key);
    expect(manualPositionKey(board, "EE")).not.toBe(key);
    expect(manualPositionKey({ "7,8": board["7,7"] }, "?E")).not.toBe(key);
    expect(
      manualPositionKey(
        { "7,7": { ...board["7,7"], points: 0, wildcard: true } },
        "?E",
      ),
    ).not.toBe(key);
  });
});
