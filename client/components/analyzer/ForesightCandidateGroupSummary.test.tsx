import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Move } from "@shared/api";
import type { ForesightScenario } from "@shared/foresight";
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

const branch = {
  currentMove: move,
  futureMove: { ...move, word: "JIVY" },
  favorableTiles: ["J"],
  missingLetters: ["J"],
  requiredDrawCount: 1,
  drawPathProbability: 0.1,
  refillCount: 3,
  drawProbability: 0.1,
  probabilityStatus: "calculated",
  expectedFutureScore: 20,
  rankingScore: 52,
  projectedScore: 52,
  bingoMonitoring: {
    horizontal: 0,
    vertical: 0,
    routes: [],
    coverage: "analyzed-suggestions",
  },
  interveningResponse: null,
  responseStatus: "not-modeled",
  reason: "J is a predicted draw.",
} satisfies ForesightScenario;

describe("ForesightCandidateGroupSummary", () => {
  it("makes the support row and predicted branches preview the support move", () => {
    const markup = renderToStaticMarkup(
      createElement(ForesightCandidateGroupSummary, {
        group: { id: "IVY", currentMove: move, branches: [branch] },
        index: 0,
        bestImmediateScore: 34,
        open: true,
        onOpenChange: () => undefined,
        onPreviewMove: () => undefined,
      }),
    );

    expect(markup).toContain("2 points below Analyze’s best (34)");
    expect(markup).toContain("Keep L B T R");
    expect(markup).toContain('aria-label="Collapse IVY foresight options"');
    expect(markup).toContain('aria-label="Preview supporting move IVY at M2"');
    expect(markup).toContain(
      'aria-label="Preview JIVY using supporting move IVY at M2"',
    );
    expect(markup).not.toContain("Preview IVY at M2</button>");
  });
});
