import { expect, it } from "vitest";
import { checkContinuity, draftContinuityError } from "./reference-continuity";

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

it("allows acknowledged warnings but still blocks errors", () => {
  const warning = [
    { turn: 1, boardAfter: { H8: "A" } },
    { turn: 2, boardBefore: {}, boardAfter: { H8: "B" } },
  ];
  expect(draftContinuityError(warning, false)).toMatch(/board history warning/);
  expect(draftContinuityError(warning, true)).toBeNull();
  const error = [{ turn: 1, boardAfter: {}, played: { tiles: [{ coordinate: "H8", letter: "A" }] } }];
  expect(draftContinuityError(error, true)).toMatch(/recorded tile is missing/);
});
