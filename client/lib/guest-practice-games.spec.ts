import { describe, expect, it } from "vitest";
import {
  createGuestPracticeGame,
  deleteGuestPracticeGame,
  listGuestPracticeGames,
  loadGuestPracticeGame,
  setGuestPracticeGameBagState,
  setGuestPracticeGameRack,
  submitGuestPracticeAction,
} from "./guest-practice-games";
import { clearGuestPracticeSession } from "./guest-practice-store";

const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => values.set(key, value),
  removeItem: (key: string) => values.delete(key),
};
const gamesKey = "scrabble-analyzer:guest-games:v1";
function updateStoredGame(
  id: string,
  update: (
    game: ReturnType<typeof createGuestPracticeGame>,
  ) => ReturnType<typeof createGuestPracticeGame>,
) {
  const games = JSON.parse(values.get(gamesKey) ?? "[]") as ReturnType<
    typeof createGuestPracticeGame
  >[];
  values.set(
    gamesKey,
    JSON.stringify(games.map((game) => (game.id === id ? update({ ...game, tileState: null }) : game))),
  );
}

describe("guest practice games", () => {
  it("creates and loads a browser game", () => {
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: storage },
      configurable: true,
    });
    clearGuestPracticeSession(storage);
    const game = createGuestPracticeGame({
      opponentName: "Alex",
      firstPlayer: "user",
    });
    expect(loadGuestPracticeGame(game.id)).toEqual(game);
    expect(game.id.startsWith("practice_")).toBe(true);
  });

  it("clears malformed practice-game storage", () => {
    values.set("scrabble-analyzer:guest-games:v1", "not-json");
    expect(listGuestPracticeGames("ongoing")).toEqual([]);
    expect(values.has("scrabble-analyzer:guest-games:v1")).toBe(false);
  });

  it("lists and deletes only browser practice games", () => {
    const game = createGuestPracticeGame({ opponentName: "Sam" });
    expect(listGuestPracticeGames("ongoing").map(({ id }) => id)).toContain(
      game.id,
    );
    deleteGuestPracticeGame(game.id);
    expect(loadGuestPracticeGame(game.id)).toBeNull();
  });

  it("moves selected bag tiles into the practice rack", () => {
    const game = createGuestPracticeGame({ opponentName: "Rack test" });
    const tileId = game.bag[0].id;
    const nextGame = setGuestPracticeGameRack(game.id, game.players[0].id, [
      tileId,
    ]);
    expect(nextGame.players[0].rack?.map(({ id }) => id)).toContain(tileId);
    expect(nextGame.bag.some(({ id }) => id === tileId)).toBe(false);
  });

  it("records a valid opening play and draws a replacement", () => {
    const game = createGuestPracticeGame({ opponentName: "Play test" });
    const tiles = game.bag.slice(0, 2);
    const ready = setGuestPracticeGameRack(
      game.id,
      game.players[0].id,
      game.bag.slice(0, 7).map(({ id }) => id),
    );
    const nextGame = submitGuestPracticeAction(game.id, {
      type: "play",
      playerId: ready.players[0].id,
      placements: tiles.map((tile, index) => ({
        row: 7,
        col: 7 + index,
        tileId: tile.id,
        letter: tile.letter,
      })),
    });
    expect(nextGame.board["7,7"]).toBeDefined();
    expect(nextGame.turns).toHaveLength(1);
    expect(nextGame.players[0].score).toBe(nextGame.turns[0].score);
    expect(nextGame.bagCount).toBe(ready.bag.length - 2);
  });

  it("allows a short rack without consuming hidden inventory after bag confirmation", () => {
    const game = createGuestPracticeGame({ opponentName: "Empty bag test" });
    const tiles = game.bag.slice(0, 2);
    const ready = setGuestPracticeGameRack(
      game.id,
      game.players[0].id,
      tiles.map(({ id }) => id),
    );
    updateStoredGame(game.id, (current) => ({ ...current, bag: current.bag.slice(0, 7), bagCount: 7 }));
    const empty = setGuestPracticeGameBagState(game.id, {
      playerId: ready.players[0].id,
      bagEmptyConfirmed: true,
    });
    updateStoredGame(game.id, (current) => ({
      ...current,
      board: {
        "7,8": {
          letter: game.bag[2].letter,
          points: game.bag[2].points,
        },
      },
    }));
    const nextGame = submitGuestPracticeAction(game.id, {
      type: "play",
      playerId: empty.players[0].id,
      placements: [
        {
          row: 7,
          col: 7,
          tileId: tiles[0].id,
          letter: tiles[0].letter,
        },
      ],
    });

    expect(nextGame.bagEmptyConfirmed).toBe(true);
    expect(nextGame.bag.length).toBe(empty.bag.length);
    expect(nextGame.players[0].rack).toHaveLength(1);
    expect(nextGame.status).toBe("ongoing");
  });

  it("passes twice only after confirming the deadlock", () => {
    const game = createGuestPracticeGame({ opponentName: "Pass test" });
    updateStoredGame(game.id, (current) => ({
      ...current,
      bag: [],
      bagCount: 0,
      bagEmptyConfirmed: true,
    }));
    const first = submitGuestPracticeAction(game.id, {
      type: "pass",
      playerId: game.players[0].id,
    });
    expect(first.passStreak).toBe(1);
    submitGuestPracticeAction(game.id, {
      type: "pass",
      playerId: game.players[1].id,
    });
    submitGuestPracticeAction(game.id, {
      type: "pass",
      playerId: game.players[0].id,
    });
    expect(() =>
      submitGuestPracticeAction(game.id, {
        type: "pass",
        playerId: game.players[1].id,
      }),
    ).toThrow("Both players have passed twice");
    const ended = submitGuestPracticeAction(game.id, {
      type: "pass",
      playerId: game.players[1].id,
      confirmEnd: true,
    });
    expect(ended.status).toBe("completed");
    expect(ended.endedReason).toBe("pass_deadlock");
    expect(ended.finalResult?.kind).toBe("normal");
  });

  it("exchanges known rack tiles locally", () => {
    const game = createGuestPracticeGame({ opponentName: "Exchange test" });
    const tiles = game.bag.slice(0, 2);
    const ready = setGuestPracticeGameRack(
      game.id,
      game.players[0].id,
      tiles.map(({ id }) => id),
    );
    const nextGame = submitGuestPracticeAction(game.id, {
      type: "exchange",
      playerId: ready.players[0].id,
      tileIds: tiles.map(({ id }) => id),
    });
    expect(nextGame.turns[0]?.actionType).toBe("exchange");
    expect(nextGame.players[0].rack).toHaveLength(2);
    expect(nextGame.bagCount).toBe(ready.bag.length);
  });

  it("resigns a practice game locally", () => {
    const game = createGuestPracticeGame({ opponentName: "Resign test" });
    const nextGame = submitGuestPracticeAction(game.id, {
      type: "resign",
      playerId: game.players[0].id,
    });
    expect(nextGame.status).toBe("completed");
    expect(nextGame.endedReason).toBe("resigned");
    expect(nextGame.currentPlayerId).toBeNull();
    expect(nextGame.finalResult?.winnerPlayerId).toBe(game.players[1].id);
  });

  it("records an observed opponent play without drawing", () => {
    const game = createGuestPracticeGame({ opponentName: "Opponent test" });
    const tiles = game.bag.slice(0, 2);
    const ready = setGuestPracticeGameRack(
      game.id,
      game.players[0].id,
      game.bag.slice(0, 7).map(({ id }) => id),
    );
    const opening = submitGuestPracticeAction(game.id, {
      type: "play",
      playerId: ready.players[0].id,
      placements: tiles.map((tile, index) => ({
        row: 7,
        col: 7 + index,
        tileId: tile.id,
        letter: tile.letter,
      })),
    });
    const opponent = opening.players[1];
    const observed = opening.bag[0];
    const nextGame = submitGuestPracticeAction(game.id, {
      type: "play",
      playerId: opponent.id,
      placements: [
        { row: 6, col: 7, tileId: observed.id, letter: observed.letter },
      ],
    });
    expect(nextGame.turns).toHaveLength(2);
    expect(nextGame.bagCount).toBe(opening.bag.length - 1);
    expect(nextGame.currentPlayerId).toBe(game.players[0].id);
    expect(nextGame.players[1].score).toBe(nextGame.turns[0].score);
  });

  it("settles the known rack when the empty bag ends a play", () => {
    const game = createGuestPracticeGame({ opponentName: "Final play test" });
    const tiles = [
      { id: "final-tile-a", letter: "A", points: 1 },
      { id: "final-tile-t", letter: "T", points: 1 },
    ];
    updateStoredGame(game.id, (current) => ({
      ...current,
      bag: [],
      bagCount: 0,
      players: current.players.map((player) =>
        player.role === "user" ? { ...player, rack: tiles } : player,
      ),
    }));
    const ended = submitGuestPracticeAction(game.id, {
      type: "play",
      playerId: game.players[0].id,
      placements: tiles.map((tile, index) => ({
        row: 7,
        col: 7 + index,
        tileId: tile.id,
        letter: tile.letter,
      })),
    });
    expect(ended.status).toBe("completed");
    expect(ended.endedReason).toBe("empty_bag_and_rack");
    expect(ended.finalResult?.userScore).toBe(4);
    expect(ended.finalResult?.winnerPlayerId).toBe(game.players[0].id);
  });
});
