import { describe, expect, it } from "vitest";
import { readReferenceNotes, validateReferenceNotes } from "./reference-notes";

describe("reference notes", () => {
  it("requires a play type only for a nonempty Foresight note", () => {
    expect(validateReferenceNotes({ reason: "Board is closing" })).toBeNull();
    expect(validateReferenceNotes({ foresight_note: "  " })).toBeNull();
    expect(validateReferenceNotes({ foresight_note: "Open a lane" })).toMatch(/Offensive/);
    expect(validateReferenceNotes({ foresight_note: "Block a lane", play_type: "defensive" })).toBeNull();
  });

  it("allows an unfinished foresight note in a draft", () => {
    expect(validateReferenceNotes(
      { foresight_note: "Open a lane" }, { allowIncompletePlayType: true },
    )).toBeNull();
  });

  it("reads existing and new note fields without changing them", () => {
    expect(readReferenceNotes({ foresight_note: "Save Z", play_type: "offensive" }))
      .toEqual({ reason: undefined, foresight_note: "Save Z", play_type: "offensive" });
    expect(readReferenceNotes({ foresightNote: "Legacy camel case" }).foresight_note)
      .toBe("Legacy camel case");
  });
});
