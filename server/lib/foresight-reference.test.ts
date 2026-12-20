import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { standardTileDistribution } from "../../shared/tiles";
import { searchDefensiveForesight } from "./foresight-defensive-search";
import { loadDictionary } from "./dictionary";
import { generateForesightCurrentMoves, searchForesightScenariosProgressively } from "./foresight-search";

const dictionary = loadDictionary("CSW2024");

function reference(file: string) {
  const url = new URL(`../gameplay-references/single-turn/foresight-${file}-board.json`, import.meta.url);
  const fixture = JSON.parse(readFileSync(url, "utf8"));
  const board = Object.entries(fixture.occupied_tiles).map(([square, letter]) => ({
    row: Number(square.slice(1)) - 1, col: square.charCodeAt(0) - 65, letter: String(letter),
  }));
  const rack: string[] = fixture.rack;
  const bag = Object.entries(standardTileDistribution).flatMap(([letter, n]) => Array(n).fill(letter));
  for (const letter of [...rack, ...board.map((tile) => tile.letter)]) bag.splice(bag.indexOf(letter), 1);
  const input = { board, rack, bag, dictionary: "CSW2024" as const, allowInvalidBoardWords: file === "um-i8" };
  const play = fixture.foresight.submitted_play;
  const candidate = generateForesightCurrentMoves(input, dictionary).find((move) =>
    move.word === (play.word === "CITOL" ? "CITOLA" : play.word) &&
    String.fromCharCode(65 + move.col) + (move.row + 1) === play.start_coord
  );
  expect(candidate).toBeDefined();
  return { ...input, candidates: [candidate!] };
}

it("keeps UM at I8 and legal next plays after accepting YOG for this board", async () => {
  const input = reference("um-i8");
  const result = await searchForesightScenariosProgressively({ ...input, scope: "quick" }, dictionary, () => {});
  expect(result.candidateGroups?.[0].currentMove).toMatchObject({ word: "UM", score: 15 });
  expect(result.scenarios.length).toBeGreaterThan(0);
  expect(generateForesightCurrentMoves({ ...input, allowInvalidBoardWords: false }, dictionary)).toEqual([]);
});

it("keeps all four QI bingo words reachable with one wildcard slot", async () => {
  const input = reference("qi-k7");
  const result = await searchForesightScenariosProgressively({ ...input, scope: "selected" }, dictionary, () => {});
  expect(result.progress?.totalCurrentPlays).toBe(1);
  expect(result.selectedGroup?.currentMove.word).toBe("QI");
  for (const [word, tile, row, score] of [
    ["CAYENNE", "E", 2, 76], ["TENANCY", "T", 0, 93], ["CANNERY", "R", 0, 85], ["LYNCEAN", "L", 0, 82],
  ]) {
    expect(result.selectedGroup?.drawPlays).toContainEqual(
      expect.objectContaining({ word, row, col: 1, direction: "vertical", draw: [tile], score }),
    );
  }
});

it.each([
  ["um-i8", [["DAISIES", "IS", 0, 10, 96]]],
  ["gor-j8", [
    ["TRAINER", "IR", 10, 4, 83], ["DRAGNET", "DG", 10, 4, 91], ["TANAGER", "AG", 10, 4, 87],
  ]],
] as const)("checks the two-tile reference routes for %s", async (file, expected) => {
  const input = reference(file);
  const result = await searchForesightScenariosProgressively({ ...input, scope: "selected" }, dictionary, () => {});
  for (const [word, tiles, row, col, score] of expected) {
    const route = result.selectedGroup?.drawPlays?.find((r) => r.word === word && r.row === row && r.col === col);
    expect(route?.draw.slice().sort().join("")).toBe(tiles);
    expect(route?.score).toBe(score);
    expect(route?.probability).toBeGreaterThan(0);
  }
}, 15000);

it.each([
  ["z-j6", ["AIZLE"]],
  ["ava-i2", ["FAVA", "KAVA", "LAVA"]],
  ["rzo-h6", ["AREFY", "REEFY", "REIFY", "ROOFY"]],
] as const)("shows documented one-tile draws for %s", async (file, expected) => {
  const input = reference(file);
  const result = await searchForesightScenariosProgressively({ ...input, scope: "selected" }, dictionary, () => {});
  const routes = result.selectedGroup?.drawPlays ?? [];
  for (const word of expected) expect(routes.some((route) => route.word === word)).toBe(true);
  if (file === "z-j6") expect(routes.find((r) => r.word === "AIZLE")).toMatchObject({
    row: 3, col: 9, score: 34, draw: ["Z"],
  });
});

it.each(["defensive-citola-j2", "neolith-m2"])("compares access for %s", (file) => {
  const input = reference(file);
  const result = searchDefensiveForesight({ ...input, pendingMove: input.candidates[0] }, dictionary);
  const access = result.candidateGroups?.[0].access;
  const pair = [access?.before, access?.after];
  if (file === "neolith-m2") {
    expect(pair.map((a) => a?.columns[12])).toEqual([5, 0]);
    expect(pair.map((a) => a?.seven)).toEqual([55, 47]);
  } else {
    expect(pair.map((a) => a?.rowOne)).toEqual([1, 0]);
    expect(pair.map((a) => a?.seven)).toEqual([21, 13]);
  }
});
