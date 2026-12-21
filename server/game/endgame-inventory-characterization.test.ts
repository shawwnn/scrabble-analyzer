import { describe, expect, it } from "vitest";
import { drawableBagCount, playEndsWithEmptyRack } from "../../shared/game-action-rules";
import { advanceTileState } from "../../shared/game-tile-state";
import { getTileBagPreviewCount } from "../../client/lib/tile-bag-inventory";

describe("endgame draw regressions", () => {
  it("uses the physical count for either turn", () => {
    const state = { physicalBagCount: 1, opponentRackCount: 7, initialUserSlots: 0 };
    expect(drawableBagCount(8, false, state.physicalBagCount)).toBe(1);
    for (const role of ["user", "opponent"] as const) {
      const next = advanceTileState(state, role, 3);
      expect(drawableBagCount(role === "user" ? 7 : 5, false, next.physicalBagCount)).toBe(0);
    }
  });
  it("honors explicit empty confirmation for legacy games", () => {
    expect(drawableBagCount(7, true)).toBe(0);
    expect(playEndsWithEmptyRack(drawableBagCount(7, true), 0)).toBe(true);
  });
  it("ends with an empty rack even when opponent tiles remain unseen", () => {
    expect(playEndsWithEmptyRack(drawableBagCount(7, false, 0), 0)).toBe(true);
    expect(playEndsWithEmptyRack(drawableBagCount(7, false, 0), null, true)).toBe(true);
  });
  it("retains the old preview only for untracked games", () => {
    expect(getTileBagPreviewCount({ candidateCount: 8, activeRole: "opponent" })).toBe(1);
    expect(getTileBagPreviewCount({ candidateCount: 8, activeRole: "user" })).toBe(8);
  });
});
