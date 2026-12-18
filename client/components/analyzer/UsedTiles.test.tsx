import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import UsedTiles from "./UsedTiles";

describe("UsedTiles", () => {
  it("renders bag tile faces with points and distinguishes blanks", () => {
    const markup = renderToStaticMarkup(
      <UsedTiles tiles={[{ letter: "A" }, { letter: "R" }, { letter: "?", blank: true }]} compact />,
    );
    expect(markup).toContain('aria-label="Used tiles: A R ?"');
    expect(markup).toContain("bg-tile");
    expect(markup).toContain("border-sky-300");
    expect(markup).toContain(">0</small>");
  });

  it("shows a dash when there are no used tiles", () => {
    expect(renderToStaticMarkup(<UsedTiles tiles={[]} />)).toContain("—");
  });
});
