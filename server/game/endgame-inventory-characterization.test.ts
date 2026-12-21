import { describe, expect, it } from "vitest";
import { drawableBagCount, playEndsWithEmptyRack } from "../../shared/game-action-rules";
import { getTileBagPreviewCount } from "../../client/lib/tile-bag-inventory";

// Mirrors the user-turn calculation in Game.tsx and the server's manual draw limit.
const currentUserDraw = (played: number, unseen: number, confirmed = false) =>
  Math.min(played, drawableBagCount(unseen, confirmed));

describe("endgame inventory characterization", () => {
  it("shows why the opponent-turn preview can look correct", () => {
    expect(getTileBagPreviewCount({ candidateCount: 8, activeRole: "opponent" })).toBe(1);
    expect(getTileBagPreviewCount({ candidateCount: 8, activeRole: "user" })).toBe(8);
  });

  it("honors the explicit physical-empty confirmation", () => {
    expect(currentUserDraw(3, 7, true)).toBe(0);
    expect(playEndsWithEmptyRack(drawableBagCount(7, true), 0)).toBe(true);
  });

  it.fails("should limit a user draw to the one physical tile left", () => {
    // Six hidden opponent tiles plus one physical bag tile.
    expect(currentUserDraw(3, 7)).toBe(1);
  });

  it.fails("should offer no draw after the opponent draws the last tile", () => {
    expect(currentUserDraw(3, 7)).toBe(0);
  });

  it.fails("should recognize an empty user rack when only hidden opponent tiles remain", () => {
    expect(playEndsWithEmptyRack(drawableBagCount(7, false), 0)).toBe(true);
  });
});
