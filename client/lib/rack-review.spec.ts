import { describe, expect, it } from "vitest";
import { replaceReviewedRackLetter } from "./rack-review";

describe("rack review corrections", () => {
  it("replaces the selected tile while preserving the rest of the rack", () => {
    expect(replaceReviewedRackLetter("IYNADAB", "rack-7", "E")).toBe("IYNADAE");
    expect(replaceReviewedRackLetter("AZE?INQ", "rack-7", "G")).toBe("AZE?ING");
    expect(replaceReviewedRackLetter("UNELINQ", "rack-7", "G")).toBe("UNELING");
  });

  it("rejects invalid slots and letters", () => {
    expect(replaceReviewedRackLetter("ABC", "rack-7", "G")).toBeNull();
    expect(replaceReviewedRackLetter("ABC", "rack-0", "G")).toBeNull();
    expect(replaceReviewedRackLetter("ABC", "rack-1", "GG")).toBeNull();
  });
});
