import { expect, it } from "vitest";
import { isRackDraft, markRackDraft } from "./manual-hint-position";

it("preserves rack origin across a move and blank assignment without marking permanent tiles", () => {
  const original = { letter: "?", points: 0, wildcard: true };
  const draft = markRackDraft(original);
  const moved = { "7,8": draft };
  const assigned = { ...moved["7,8"], letter: "A" };
  expect(isRackDraft(assigned)).toBe(true);
  expect(isRackDraft(original)).toBe(false);
  expect(isRackDraft(JSON.parse(JSON.stringify(assigned)))).toBe(false);
});
