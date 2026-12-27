import { describe, expect, it } from "vitest";
import { parseAnalyzerJson } from "./analyzer-json";

describe("screenshot wildcard JSON", () => {
  it("preserves assigned wildcards from a screenshot export", () => {
    const result = parseAnalyzerJson(JSON.stringify({ board: { H8: "A", I8: "T" }, rack: "IEIENRD", wildcards: { I8: "T" } }));
    expect(result.board["7,7"]).toMatchObject({ letter: "A", points: 1 });
    expect(result.board["7,8"]).toMatchObject({ letter: "T", points: 0, wildcard: true });
  });

  it("rejects missing or conflicting wildcard tiles", () => {
    for (const wildcards of [{ I8: "A" }, { H8: "T" }]) {
      expect(() => parseAnalyzerJson(JSON.stringify({ board: { H8: "A" }, rack: "ABC", wildcards }))).toThrow(/Wildcard/);
    }
  });
});

describe("parseAnalyzerJson", () => {
  it("converts human board coordinates and a rack string", () => {
    const result = parseAnalyzerJson(
      JSON.stringify({
        board: { H8: "A", I8: "T" },
        rack: "b c ?",
      }),
    );

    expect(result.board).toEqual({
      "7,7": { letter: "A", points: 1 },
      "7,8": { letter: "T", points: 1 },
    });
    expect(result.rack).toBe("BC?");
  });

  it("supports a blank board tile and rack arrays", () => {
    const result = parseAnalyzerJson(
      JSON.stringify({
        board: { H8: { letter: "Q", blank: true } },
        rack: ["A", "?"],
      }),
    );

    expect(result.board["7,7"]).toEqual({
      letter: "Q",
      points: 0,
      wildcard: true,
    });
    expect(result.rack).toBe("A?");
  });

  it("accepts fixture-style occupied tiles and coordinate tile lists", () => {
    const fixture = parseAnalyzerJson(
      JSON.stringify({
        occupied_tiles: { H8: "A", I8: "T" },
        rack: ["A", "B", "C"],
      }),
    );
    const list = parseAnalyzerJson(
      JSON.stringify({
        board: [
          { coordinate: "H8", letter: "A" },
          { coord: "I8", letter: "T" },
        ],
        rack: { tiles: [{ letter: "A" }, { blank: true }] },
      }),
    );

    expect(fixture.sourceFormat).toBe("fixture occupied_tiles map");
    expect(fixture.coordinates).toEqual(["H8", "I8"]);
    expect(list.sourceFormat).toBe("coordinate tile list");
    expect(list.rack).toBe("A?");
  });

  it("accepts zero-based and explicitly one-based row/col tiles", () => {
    const zeroBased = parseAnalyzerJson(
      JSON.stringify({
        board: [{ row: 7, col: 7, letter: "A" }],
        rack: "A",
      }),
    );
    const oneBased = parseAnalyzerJson(
      JSON.stringify({
        coordinateSystem: "one-based",
        board: [{ row: 8, col: 8, letter: "A" }],
        rack: "A",
      }),
    );

    expect(zeroBased.board).toEqual(oneBased.board);
    expect(zeroBased.sourceFormat).toBe("engine row/col tile list");
  });

  it("reports invalid coordinates and rack values", () => {
    expect(() =>
      parseAnalyzerJson(JSON.stringify({ board: { P1: "A" }, rack: "A" })),
    ).toThrow("Invalid board coordinate");
    expect(() =>
      parseAnalyzerJson(JSON.stringify({ board: {}, rack: "ABCDEFGH" })),
    ).toThrow("between 1 and 7");
  });
});
