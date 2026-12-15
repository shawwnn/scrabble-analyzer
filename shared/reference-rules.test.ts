import { expect, it } from "vitest";
import { canSeedReference, nextGameId, nextReferenceId, referenceId } from "./reference-rules";

it("suggests stable IDs without replacing an existing reference", () => {
  expect(referenceId("", ["L", "B", "T"])).toBe("lbt");
  expect(nextReferenceId("lbt", ["lbt", "lbt-2"])).toBe("lbt-3");
  expect(nextGameId(["full-game-001", "full-game-003"])).toBe("full-game-004");
});

it("protects a site-edited record from a later Git seed", () => {
  expect(canSeedReference({ origin: "site" })).toBe(false);
  expect(canSeedReference({ origin: "git" })).toBe(true);
});
