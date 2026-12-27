import { describe, expect, it } from "vitest";
import { screenshotManualTransfer } from "./screenshot-manual-transfer";

describe("screenshot transfer to Manual Board", () => {
  it("restores coordinates, rack and assigned wildcards without changing the position", () => {
    const position = { board: { H8: "A", I8: "T" }, rack: "NESEAIU", wildcards: { I8: "T" } };
    expect(screenshotManualTransfer(position)).toEqual({
      board: [
        { row: 7, col: 7, letter: "A" },
        { row: 7, col: 8, letter: "T", blank: true },
      ],
      rack: "NESEAIU", source: "screenshot",
    });
    expect(position.wildcards).toEqual({ I8: "T" });
  });

  it("rejects an invalid wildcard before navigation", () => {
    expect(() => screenshotManualTransfer({
      board: { H8: "A" }, rack: "ABC", wildcards: { H8: "T" },
    })).toThrow(/wildcard/);
  });
});
