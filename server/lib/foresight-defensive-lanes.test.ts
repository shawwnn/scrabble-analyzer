import { createGrid } from "./board";
import { countAccess } from "./foresight-defensive-access";
import { expect, it } from "vitest";
import { createDictionary } from "./dictionary";
import { canFillLane } from "./foresight-defensive-lanes";

it("respects cross checks, tile multiplicity and blanks without consuming the pool", () => {
  const { root } = createDictionary(["ABA"]);
  const pool = new Map([["A", 1]]);
  expect(canFillLane([1, "B", 1], root, pool)).toBe(false);
  pool.set("?", 1);
  expect(canFillLane([1, "B", 1], root, pool)).toBe(true);
  expect(canFillLane([1, "B", 2], root, pool)).toBe(false);
  expect([...pool.values()]).toEqual([1, 1]);
});

it("counts a span once even when two different words fit", () => {
  const grid = createGrid();
  grid[1][0] = { letter: "T", blank: false };
  const dict = createDictionary(["AT", "AB", "AC"]);
  expect(countAccess(grid, dict, new Map([["?", 2]])).rowOne).toBe(1);
});
