import { describe, expect, it } from "vitest";
import {
  nextScreenshotReviewLocation, screenshotRackEditFlags, screenshotReviewChecks,
  screenshotReviewLocations, screenshotTileInventory,
} from "./screenshot-review";

const position = { board: { H8: "A", I8: "T" }, rack: "IEIENRD", wildcards: { I8: "T" } };

describe("screenshot review checks", () => {
  it("replaces indexed rack flags after an edit can shift the tiles", () => {
    const flags = screenshotRackEditFlags(["H8", "rack-2", "rack-5"]);
    expect(flags).toEqual(["H8", "rack-review"]);
    expect(screenshotRackEditFlags(flags)).toEqual(flags);
    expect(screenshotReviewChecks({ ...position, rack: "BCD" }, ["rack-review"]).complete).toBe(false);
  });

  it("counts detected tiles and excludes unresolved locations", () => {
    expect(screenshotReviewChecks(position, ["H8", "rack-7"])).toEqual({
      boardPassed: 1, boardTotal: 2, rackPassed: 6, rackTotal: 7, complete: false,
    });
    expect(screenshotReviewChecks(position, []).complete).toBe(true);
  });

  it("does not pass invalid positions or orphan wildcards", () => {
    expect(screenshotReviewChecks({ ...position, rack: "" }, []).complete).toBe(false);
    expect(screenshotReviewChecks({ ...position, wildcards: { I8: "X" } }, []).boardPassed).toBe(1);
    expect(screenshotReviewChecks({ ...position, wildcards: { A1: "A" } }, []).complete).toBe(false);
    expect(screenshotReviewChecks({ ...position, board: { P1: "A" } }, []).complete).toBe(false);
  });

  it("requires all flags to be resolved even when a location is absent", () => {
    expect(screenshotReviewChecks(position, ["A1"]).complete).toBe(false);
  });
});

describe("screenshot tile navigation", () => {
  it("includes uncertain and excess tiles once, including rack tiles", () => {
    const locations = screenshotReviewLocations({
      board: { A1: "Q", B1: "Q", C1: "A" }, rack: "Q?", wildcards: {},
    }, ["B1", "rack-1"]);
    expect(locations).toEqual(["B1", "rack-1", "A1"]);
  });

  it("cycles through locations and handles an empty list", () => {
    const locations = ["H8", "rack-2"];
    expect(nextScreenshotReviewLocation(locations, null)).toBe("H8");
    expect(nextScreenshotReviewLocation(locations, "H8")).toBe("rack-2");
    expect(nextScreenshotReviewLocation(locations, "rack-2")).toBe("H8");
    expect(nextScreenshotReviewLocation([], null)).toBeNull();
  });

  it("drops indexed rack warnings after editing rack text", () => {
    expect(screenshotRackEditFlags(["H8", "rack-2"])).toEqual(["H8", "rack-review"]);
  });
});

describe("screenshot tile inventory", () => {
  it("allows unseen tiles and counts board wildcards as blanks", () => {
    expect(screenshotTileInventory(position)).toEqual({ total: 9, excess: [], valid: true });
    expect(screenshotTileInventory({
      board: { A1: "Q", B1: "Q" }, wildcards: { B1: "Q" }, rack: "?",
    }).valid).toBe(true);
  });

  it("reports excess letters and blanks across the board and rack", () => {
    expect(screenshotTileInventory({
      board: { A1: "Q", B1: "Q", C1: "A" }, wildcards: { C1: "A" }, rack: "??",
    })).toEqual({
      total: 5,
      excess: [{ letter: "?", count: 3, maximum: 2 }, { letter: "Q", count: 2, maximum: 1 }],
      valid: false,
    });
  });

  it("rejects more than 100 visible tiles", () => {
    const board = Object.fromEntries(Array.from({ length: 100 }, (_, index) => [
      `${String.fromCharCode(65 + index % 15)}${Math.floor(index / 15) + 1}`, "A",
    ]));
    expect(screenshotTileInventory({ board, wildcards: {}, rack: "A" })).toMatchObject({
      total: 101, valid: false,
    });
  });
});
