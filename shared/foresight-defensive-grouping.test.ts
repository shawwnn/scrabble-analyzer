import { describe, expect, it } from "vitest";
import type { DefensiveForesightWarning } from "./foresight-defensive-contract";
import { groupDefensiveWarnings } from "./foresight-defensive-contract";

const warning = (
  code: DefensiveForesightWarning["code"],
  severity: DefensiveForesightWarning["severity"] = "warning",
  confidence: DefensiveForesightWarning["confidence"] = "likely",
): DefensiveForesightWarning => ({
  code,
  severity,
  confidence,
  evidence: [],
  reason: code,
});

describe("groupDefensiveWarnings", () => {
  it("groups repeated warnings by threat type and preserves evidence", () => {
    const groups = groupDefensiveWarnings([
      warning("HOOK_EXPOSURE"),
      warning("HOOK_EXPOSURE", "high", "high-risk"),
      warning("PREMIUM_ACCESS", "high", "likely"),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      code: "HOOK_EXPOSURE",
      count: 2,
      severity: "high",
      confidence: "high-risk",
    });
    expect(groups[0]?.warnings).toHaveLength(2);
    expect(groups[1]?.code).toBe("PREMIUM_ACCESS");
  });
});
