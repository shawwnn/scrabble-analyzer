import { describe, expect, it } from "vitest";
import { showSuggestionMoves, switchSuggestionTab } from "@/lib/suggestion-tabs";

describe("suggestion tabs", () => {
  it("only shows moves belonging to the active tab", () => {
    expect(showSuggestionMoves("letters", null)).toBe(true);
    expect(showSuggestionMoves("sequence", null)).toBe(false);
    expect(showSuggestionMoves("sequence", { sequence: "BIDE" })).toBe(true);
    expect(showSuggestionMoves("letters", { sequence: "BIDE" })).toBe(false);
    expect(showSuggestionMoves("sequence", { contains: "AR" } as { sequence?: string })).toBe(false);
  });

  it("restores each tab's own results and filter when switching back", () => {
    const letters = { filter: "AR", results: ["CAR"] };
    const sequence = { filter: "BIDE", results: ["ABIDER"] };
    const first = switchSuggestionTab({}, "letters", "sequence", letters);
    expect(first.restored).toBeUndefined();
    const second = switchSuggestionTab(first.views, "sequence", "letters", sequence);
    expect(second.restored).toEqual(letters);
    const third = switchSuggestionTab(second.views, "letters", "sequence", letters);
    expect(third.restored).toEqual(sequence);
    expect(first.views).toEqual({ letters });
  });
});
