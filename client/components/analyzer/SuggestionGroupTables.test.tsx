import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FutureSuggestionGroups } from "./SuggestionGroupTables";

const results = [{
  dictionary: "CSW2024" as const,
  total: 1,
  words: [{ word: "ABIDER", bagTiles: ["A", "R"] }],
}];

describe("future sequence results", () => {
  it("uses the shared results table and tile faces on desktop", () => {
    const html = renderToStaticMarkup(<FutureSuggestionGroups results={results} compact={false} sort="length" />);
    expect(html).toContain("<table");
    expect(html).toContain("Best placement");
    expect(html).toContain("ABIDER");
    expect(html).toContain('aria-label="Used tiles: A R"');
  });

  it("uses the shared compact result rows on mobile", () => {
    const html = renderToStaticMarkup(<FutureSuggestionGroups results={results} compact sort="length" />);
    expect(html).not.toContain("<table");
    expect(html).toContain("ABIDER");
    expect(html).toContain(">Used</span>");
    expect(html).toContain('aria-label="Used tiles: A R"');
  });
});
