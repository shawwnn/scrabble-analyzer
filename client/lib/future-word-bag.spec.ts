import { describe, expect, it } from "vitest";
import { deriveFutureWordBag } from "./future-word-bag";

describe("remaining future-word inventory", () => {
  it("keeps A and R available after removing the BIDEDEE rack", () => {
    const bag = deriveFutureWordBag([], [..."BIDEDEE"]);
    expect(bag).toHaveLength(93);
    expect(bag).toContain("A");
    expect(bag).toContain("R");
    expect(bag.filter((tile) => tile === "E")).toHaveLength(9);
  });

  it("removes board tiles and treats board blanks as blanks", () => {
    const bag = deriveFutureWordBag([
      { row: 7, col: 7, letter: "Q" },
      { row: 7, col: 8, letter: "Z", blank: true },
    ], ["?"]);
    expect(bag).toHaveLength(97);
    expect(bag).not.toContain("Q");
    expect(bag.filter((tile) => tile === "?")).toHaveLength(0);
    expect(bag).toContain("Z");
  });
});
