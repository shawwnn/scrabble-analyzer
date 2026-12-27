import { describe, expect, it } from "vitest";
import { screenshotRackEditFlags, screenshotReviewChecks } from "./screenshot-review";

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
