import { describe, expect, it } from "vitest";
import { singleTurnDraftFromFixture } from "./single-turn-draft";

describe("single-turn draft conversion", () => {
  it("copies the board, rack, and Foresight metadata without mutating the source", () => {
    const fixture = { occupied_tiles: { H8: "A" }, rack: ["?", "Z"], foresight: { reason: "keep" } };
    const draft = singleTurnDraftFromFixture("foresight-example", fixture);
    draft.occupiedTiles.H8 = "B";
    draft.rack.push("E");
    (draft.source.foresight as { reason: string }).reason = "changed";
    expect(fixture).toEqual({ occupied_tiles: { H8: "A" }, rack: ["?", "Z"], foresight: { reason: "keep" } });
    expect(draft.title).toBe("foresight-example");
  });

  it("rejects invalid board coordinates and rack tiles", () => {
    expect(() => singleTurnDraftFromFixture("test", { occupied_tiles: { Z99: "A" }, rack: [] })).toThrow();
    expect(() => singleTurnDraftFromFixture("test", { occupied_tiles: {}, rack: ["AA"] })).toThrow();
  });
});
