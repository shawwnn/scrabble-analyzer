import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { loadDictionary } from "./dictionary";
import { generateForesightCurrentMoves } from "./foresight-search";
import { searchDefensiveForesight } from "./foresight-defensive-search";

const dictionary = loadDictionary("CSW2024");

function replay(file: string, word: string) {
  const fixture = JSON.parse(readFileSync(
    new URL(`../gameplay-references/single-turn/${file}.json`, import.meta.url), "utf8",
  ));
  const board = Object.entries(fixture.occupied_tiles).map(([coord, letter]) => ({
    row: Number(coord.slice(1)) - 1,
    col: coord.charCodeAt(0) - 65,
    letter: String(letter),
  }));
  const input = { board, rack: fixture.rack, dictionary: "CSW2024" as const, bag: ["A"] };
  const moves = generateForesightCurrentMoves(input, dictionary);
  const pendingMove = moves.find((move) => move.word === word);
  expect(pendingMove).toBeDefined();
  return searchDefensiveForesight({ ...input, pendingMove, candidates: [] }, dictionary);
}

it("keeps ABIDE at D1 after VARIOLATE", () => {
  const result = replay("foresight-incidents/foresight-defensive-bide-abide-variolate", "VARIOLATE");
  expect(result.warnings).toContainEqual(expect.objectContaining({
    possibleReplies: ["ABIDE"], affectedCoordinates: ["D1"], existingRisk: true,
  }));
});

it("evaluates the full CITOLA word at J2 without promising a block", () => {
  const result = replay("foresight-defensive-citola-j2-board", "CITOLA");
  expect(result.candidateGroups?.[0].currentMove).toMatchObject({ row: 1, col: 9, word: "CITOLA" });
  expect(result.recommendedMove).toBeUndefined();
});
