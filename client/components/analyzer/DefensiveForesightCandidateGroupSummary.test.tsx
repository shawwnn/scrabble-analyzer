import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DefensiveForesightWarning } from "@shared/foresight-defensive-contract";
import { groupDefensiveWarnings } from "@shared/foresight-defensive-contract";
import DefensiveForesightCandidateGroupSummary from "./DefensiveForesightCandidateGroupSummary";

const warning = (
  word: string,
  probability: number,
): DefensiveForesightWarning => ({
  code: "HOOK_EXPOSURE",
  severity: "warning",
  confidence: "likely",
  evidence: [],
  reason: `Possible reply ${word}`,
  possibleReplies: [word],
  affectedCoordinates: ["M1"],
  probability,
});

describe("DefensiveForesightCandidateGroupSummary", () => {
  it("keeps routes beyond the three-item preview reachable", () => {
    const warnings = ["AIVY", "BIVY", "CIVY", "DIVY", "EIVY"].map(
      (word, index) => warning(word, 1 - index / 10),
    );
    const markup = renderToStaticMarkup(
      createElement(DefensiveForesightCandidateGroupSummary, {
        group: {
          id: "ivy-m2",
          currentMove: {
            word: "IVY", row: 1, col: 12, direction: "vertical", tiles: [], score: 9,
            rackTilesUsed: 3, bingo: false, leftoverRack: [],
            wordLength: 3, firstTile: null, hooks: [], boardTilesUsed: [], bingoBonus: 0, crosswords: [],
          },
          access: {
            before: { rowOne: 1, seven: 7, columns: Array(15).fill(1) },
            after: { rowOne: 0, seven: 6, columns: Array(15).fill(0) },
          },
          warnings,
          threatGroups: groupDefensiveWarnings(warnings),
        },
        index: 0,
        open: true,
        onOpenChange: () => undefined,
      }),
    );
    expect(markup).toContain("Seven tiles down column M · 1 → 0");
    expect(markup.match(/Watch for/g)).toHaveLength(1);
    expect(markup).toContain("Show 2 more routes");
    expect(markup).toContain(">EIVY</strong>");
  });
});
