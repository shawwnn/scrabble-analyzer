import { describe, expect, it } from "vitest";
import { createGrid } from "./board";
import { createDictionary, loadDictionary } from "./dictionary";
import { detectBingoHooks } from "./hook-detector";

describe("bingo hook detector", () => {
  it("finds horizontal and vertical main-word hooks with exactly seven new squares", () => {
    const grid = createGrid();
    grid[7][7] = { letter: "A", blank: false };
    const lines = detectBingoHooks(grid, createDictionary(["ABCDEFGH"]));
    expect(lines).toHaveLength(2);
    expect(lines.map((line) => line.direction)).toEqual([
      "horizontal",
      "vertical",
    ]);
    for (const line of lines) {
      expect(line.exampleWord).toBe("ABCDEFGH");
      expect(line.hooks).toEqual([{ row: 7, col: 7, letter: "A" }]);
      expect(line.openSquares).toHaveLength(7);
    }
    expect(grid[7][7]).toEqual({ letter: "A", blank: false });
  });

  it("does not count an empty board or parallel-only connections", () => {
    const grid = createGrid();
    const dictionary = createDictionary(["ABCDEFGH"]);
    expect(detectBingoHooks(grid, dictionary)).toEqual([]);
    grid[7][7] = { letter: "X", blank: false };
    expect(detectBingoHooks(grid, dictionary)).toEqual([]);
  });

  it("excludes parallel-only plays even when the cross-word is valid", () => {
    const grid = createGrid();
    grid[6][7] = { letter: "X", blank: false };
    const lines = detectBingoHooks(grid, createDictionary(["ABCDEFGH", "XA"]));
    expect(lines).toEqual([]);
  });

  it("finds a real bingo using multiple fixed letters", () => {
    const grid = createGrid();
    grid[7][6] = { letter: "R", blank: false };
    grid[7][7] = { letter: "E", blank: false };
    const line = detectBingoHooks(grid, loadDictionary("CSW2024")).find(
      (candidate) =>
        candidate.direction === "horizontal" &&
        candidate.row === 7 &&
        candidate.col === 6,
    );
    expect(line?.hooks.map((tile) => tile.letter)).toEqual(["R", "E"]);
    expect(line?.openSquares).toHaveLength(7);
  });

  it("requires every perpendicular word to be valid", () => {
    const grid = createGrid();
    grid[7][1] = { letter: "A", blank: true };
    grid[6][2] = { letter: "X", blank: false };
    const isTarget = (line: ReturnType<typeof detectBingoHooks>[number]) =>
      line.direction === "horizontal" && line.row === 7 && line.col === 1;
    expect(
      detectBingoHooks(grid, createDictionary(["ABCDEFGH"])).some(isTarget),
    ).toBe(false);
    const line = detectBingoHooks(
      grid,
      createDictionary(["ABCDEFGH", "XB"]),
    ).find(isTarget);
    expect(line?.hooks[0]).toEqual({
      row: 7,
      col: 1,
      letter: "A",
      blank: true,
    });
  });

  it("includes fixed letters inside the word and respects word boundaries", () => {
    const grid = createGrid();
    grid[4][4] = { letter: "D", blank: false };
    const lines = detectBingoHooks(grid, createDictionary(["ABCDEFGHI"]));
    expect(lines).toEqual([]);
    const bingoLines = detectBingoHooks(grid, createDictionary(["ABCDEFGH"]));
    expect(
      bingoLines.some(
        (line) =>
          line.direction === "horizontal" && line.row === 4 && line.col === 1,
      ),
    ).toBe(true);
    grid[4][0] = { letter: "Z", blank: false };
    expect(
      detectBingoHooks(grid, createDictionary(["ABCDEFGH"])).some(
        (line) =>
          line.direction === "horizontal" && line.row === 4 && line.col === 1,
      ),
    ).toBe(false);
  });
});
