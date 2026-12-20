import { expect, it } from "vitest";
import { gameHintPosition } from "./game-hint-position";

it("keeps committed tiles separate and reconstructs physical blanks for a live turn", () => {
  const board = { "7,7": { letter: "A", points: 1 } };
  const blank = { letter: "T", wildcard: true, points: 0 };
  const draft = gameHintPosition("g:1", board, [{ letter: "B" }], { "7,8": blank });
  const original = gameHintPosition("g:1", board, [blank, { letter: "B" }], {});
  expect(draft.request).toEqual(original.request);
  expect(draft.request.rack).toEqual(["?", "B"]);
  expect(draft.request.board).toEqual([{ row: 7, col: 7, letter: "A" }]);
  expect(draft.tiles).toEqual([{ row: 7, col: 8, letter: "T", blank: true }]);
  expect(gameHintPosition("", board, [blank], {})).toBeNull();
  expect(gameHintPosition("g:2", board, [], {})).toBeNull();
});
