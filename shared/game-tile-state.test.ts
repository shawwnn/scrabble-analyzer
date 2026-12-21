import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advanceTileState, enterInitialUserTiles, newGameTileState, reconcileTileState, validTileState } from "./game-tile-state";
import { drawableBagCount, playEndsWithEmptyRack } from "./game-action-rules";

describe("physical bag state", () => {
  it("reserves initial rack tiles without consuming the physical bag", () => {
    const initial = newGameTileState();
    expect(validTileState(initial, 100)).toBe(true);
    const entered = enterInitialUserTiles(initial, 7);
    expect(entered).toEqual({ physicalBagCount: 86, opponentRackCount: 7, initialUserSlots: 0 });
    expect(validTileState(entered, 93)).toBe(true);
  });
  it.each(["user", "opponent"] as const)("draws only the last tile for %s", (player) => {
    const state = advanceTileState({ physicalBagCount: 1, opponentRackCount: 7, initialUserSlots: 0 }, player, 3);
    expect(state.physicalBagCount).toBe(0);
    expect(state.opponentRackCount).toBe(player === "user" ? 7 : 5);
    expect(drawableBagCount(7, false, state.physicalBagCount)).toBe(0);
    expect(playEndsWithEmptyRack(state.physicalBagCount, 0)).toBe(true);
  });
  it("rejects inconsistent legacy reconciliation", () => {
    expect(reconcileTileState(7, 0, 0)?.opponentRackCount).toBe(7);
    expect(reconcileTileState(15, 0, 0)).toBeNull();
    expect(reconcileTileState(7, -1, 0)).toBeNull();
  });
  it.each([1, 2, 3])("matches all saved game %i transitions", (index) => {
    const game = JSON.parse(readFileSync("docs/edge/endgame-fixtures/game-" + index + ".json", "utf8"));
    let state = { physicalBagCount: 7, opponentRackCount: game.snapshot.racks.opponent.length, initialUserSlots: 0 };
    for (const turn of game.turns.filter(t => t.turnNumber >= game.snapshot.turnNumber)) {
      state = advanceTileState(state, turn.player, turn.placements.length);
      expect(state.physicalBagCount).toBe(turn.bagAfter);
      expect(state.opponentRackCount).toBe(turn.opponentRackCount);
      expect(validTileState(state, turn.unseenCount)).toBe(true);
    }
  });
});
