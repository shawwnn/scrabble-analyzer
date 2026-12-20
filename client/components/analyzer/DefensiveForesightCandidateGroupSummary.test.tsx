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
          currentMove: null,
          warnings,
          threatGroups: groupDefensiveWarnings(warnings),
        },
        index: 0,
        open: true,
        onOpenChange: () => undefined,
      }),
    );
    expect(markup.match(/Watch for/g)).toHaveLength(1);
    expect(markup).toContain("Show 2 more routes");
    expect(markup).toContain(">EIVY</strong>");
  });
});
