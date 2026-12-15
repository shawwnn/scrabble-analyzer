import { expect, it } from "vitest";
import { checkContinuity } from "./reference-continuity";

it("warns on a changed sequence but accepts an explicit restart", () => {
  const turns = [
    { turn: 1, boardAfter: { H8: "A" } },
    { turn: 2, boardBefore: {}, boardAfter: { H8: "B" } },
    { turn: 3, sequenceStart: "free-form" as const, boardBefore: { J4: "Z" } },
  ];
  expect(checkContinuity(turns)).toEqual([{
    turn: 2, severity: "warning", message: "Starting board differs from previous turn.",
  }]);
});
