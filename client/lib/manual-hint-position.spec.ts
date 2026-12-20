import { expect, it } from "vitest";
import { isRackDraft, manualHintPosition, markRackDraft } from "./manual-hint-position";

it("preserves rack origin across a move and blank assignment without marking permanent tiles", () => {
  const original = { letter: "?", points: 0, wildcard: true };
  const draft = markRackDraft(original);
  const moved = { "7,8": draft };
  const assigned = { ...moved["7,8"], letter: "A" };
  expect(isRackDraft(assigned)).toBe(true);
  expect(isRackDraft(original)).toBe(false);
  expect(isRackDraft(JSON.parse(JSON.stringify(assigned)))).toBe(false);
});

it("reconstructs a physical blank after assignment, movement and undo", () => {
  const blank = markRackDraft({ letter: "Z", points: 0, wildcard: true });
  const placed = manualHintPosition({ "7,7": blank }, "ER");
  expect(placed.request.board).toEqual([]);
  expect(placed.request.rack).toEqual(["E", "R", "?"]);
  expect(placed.tiles).toEqual([{ row: 7, col: 7, letter: "Z", blank: true }]);
  expect(manualHintPosition({ "6,6": blank }, "ER").request).toEqual(placed.request);
  expect(manualHintPosition({}, "ER?").request).toEqual(placed.request);
});

it("handles all seven tiles and refuses to silently truncate a conflicting rack", () => {
  const board = Object.fromEntries([..."TRAINER"].map((letter, i) => [`7,${i}`, markRackDraft({ letter, points: 1 })]));
  expect(manualHintPosition(board, "").request.rack.join("")).toBe("TRAINER");
  expect(manualHintPosition(board, "A")).toBeNull();
});
