import { expect, it } from "vitest";
import { serializePosition } from "./reference-export";

it("exports occupied blanks with their assigned letter", () => {
  expect(serializePosition({ "7,7": { letter: "E", points: 0, wildcard: true } })).toEqual({
    H8: { letter: "E", blank: true },
  });
});
