import { expect, it } from "vitest";
import { placedTiles } from "./reference-tiles";

it("records only tiles added after a free-form starting board", () => {
  expect(placedTiles({ H8: "A" }, { H8: "A", I8: { letter: "E", blank: true } }))
    .toEqual([{ coordinate: "I8", letter: "E", blank: true }]);
});
