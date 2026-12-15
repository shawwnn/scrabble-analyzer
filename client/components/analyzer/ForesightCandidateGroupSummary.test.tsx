import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Move } from "@shared/api";
import ForesightCandidateGroupSummary from "./ForesightCandidateGroupSummary";

const move = {
  word: "IVY",
  row: 1,
  col: 12,
  direction: "vertical",
  score: 32,
  tiles: [],
  leftoverRack: ["L", "B", "T", "R"],
} as Move;

describe("ForesightCandidateGroupSummary", () => {
  it("shows an explicit action to preview its supporting move", () => {
    const markup = renderToStaticMarkup(
      createElement(ForesightCandidateGroupSummary, {
        group: { id: "IVY", currentMove: move, branches: [] },
        index: 0,
        open: true,
        onOpenChange: () => undefined,
        onPreviewMove: () => undefined,
      }),
    );

    expect(markup).toContain("Preview IVY at M2");
  });
});
