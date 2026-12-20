import { expect, it } from "vitest";
import { scoreDraft } from "./hint-attempt";

const tile = (letter: string, col: number, blank = false) => ({ letter, row: 7, col, blank });
const at = { board: [tile("A", 7), tile("T", 8)], rack: ["C", "?"] };

it("scores a played blank at zero without consuming the original rack", () => {
  const draft = [tile("C", 6), tile("S", 9, true)];
  expect(scoreDraft(at, draft)).toMatchObject({ status: "valid", words: ["CATS"], score: 5 });
  expect(at.rack).toEqual(["C", "?"]);
  expect(scoreDraft(at, [tile("C", 5)])?.status).toBe("invalid");
  expect(scoreDraft(at, [])?.status).toBe("unchanged");
});

it("rejects conflicting squares, unassigned blanks and unavailable tiles", () => {
  expect(scoreDraft(at, [tile("C", 7)])).toBeNull();
  expect(scoreDraft(at, [tile("C", 6), tile("S", 6, true)])).toBeNull();
  expect(scoreDraft(at, [tile("C", 15)])).toBeNull();
  expect(scoreDraft(at, [tile("?", 6, true)])).toBeNull();
  expect(scoreDraft(at, [tile("C", 6), tile("C", 9)])).toBeNull();
  expect(scoreDraft(at, [tile("Z", 6)])).toBeNull();
});
