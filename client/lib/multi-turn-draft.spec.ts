import { expect, it } from "vitest";
import { multiTurnDraftFromGame } from "./multi-turn-draft";

it("copies an existing game without discarding turn metadata", () => {
  const game = { gameId: "full-game-001", title: "Game", turns: [
    { turn: 1, boardBefore: {}, boardAfter: { H8: { letter: "A", blank: true } }, notes: "kept" },
  ] };
  const draft = multiTurnDraftFromGame("full-game-001", game);
  draft.turns[0].notes = "edited";
  expect((game.turns[0] as { notes: string }).notes).toBe("kept");
  expect(draft.source.turns).toEqual(draft.turns);
});
