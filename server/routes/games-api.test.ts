import { once } from "node:events";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("../db/supabase.js", () => ({
  getSupabase: vi.fn(),
  hasSupabaseConfig: () => true,
}));

import { createServer } from "../index.js";
import { getSupabase } from "../db/supabase.js";

const ownerId = "owner-1";
const userPlayerId = "player-user";
const opponentPlayerId = "player-opponent";
const gameId = "game-1";

type FakeState = {
  games: Array<Record<string, unknown>>;
  gamePlayers: Array<Record<string, unknown>>;
  players: Array<Record<string, unknown>>;
  turns: Array<Record<string, unknown>>;
  gameInsertError: boolean;
  missingTurnHookColumn: boolean;
  missingGameFinalResultColumn: boolean;
  missingHookRpc: boolean;
  rpcError?: { message: string };
};

let state: FakeState;
let server: Server;
let baseUrl: string;

function freshState(): FakeState {
  return {
    games: [
      {
        id: gameId,
        owner_id: ownerId,
        status: "ongoing",
        dictionary: "TWL",
        opponent_name: "Opponent",
        current_player_id: userPlayerId,
        board: {},
        bag: [{ id: "bag-a", letter: "A", points: 1 }],
        bag_empty_confirmed: false,
        pass_streak: 0,
        ended_reason: null,
        ended_by: null,
        ended_at: null,
        is_pinned: false,
        updated_at: "2026-12-02T00:00:00.000Z",
      },
    ],
    gamePlayers: [
      {
        game_id: gameId,
        player_id: userPlayerId,
        role: "user",
        score: 0,
        rack: [{ id: "rack-a", letter: "A", points: 1 }],
        turn_order: 1,
      },
      {
        game_id: gameId,
        player_id: opponentPlayerId,
        role: "opponent",
        score: 0,
        rack: null,
        turn_order: 2,
      },
    ],
    players: [
      { id: userPlayerId, owner_id: ownerId, name: "You" },
      { id: opponentPlayerId, owner_id: ownerId, name: "Opponent" },
    ],
    turns: [],
    gameInsertError: false,
    missingTurnHookColumn: false,
    missingGameFinalResultColumn: false,
    missingHookRpc: false,
  };
}

function matches(
  row: Record<string, unknown>,
  filters: Array<[string, unknown]>,
) {
  return filters.every(([column, value]) => row[column] === value);
}

function queryFor(table: keyof FakeState) {
  let filters: Array<[string, unknown]> = [];
  let operation: "select" | "insert" | "update" | "delete" = "select";
  let payload: unknown;
  const query: Record<string, any> = {
    select: (columns?: string) => {
      query._selectsHook = columns?.split(",").includes("hook") ?? false;
      query._selectsFinalResult =
        columns?.split(",").includes("final_result") ?? false;
      return query;
    },
    eq: (column: string, value: unknown) => {
      filters = [...filters, [column, value]];
      return query;
    },
    in: (column: string, values: unknown[]) => {
      query._in = [...(query._in ?? []), [column, values]];
      return query;
    },
    order: (column: string, options?: { ascending?: boolean }) => {
      query._order = { column, ascending: options?.ascending !== false };
      return query;
    },
    limit: (count: number) => {
      query._limit = count;
      return query;
    },
    maybeSingle: async () => {
      const rows = executeSelect();
      return { data: rows[0] ?? null, error: null };
    },
    single: async () => {
      const rows = executeSelect();
      return rows[0]
        ? { data: rows[0], error: null }
        : { data: null, error: { message: "not found" } };
    },
    insert: (value: unknown) => {
      operation = "insert";
      payload = value;
      return query;
    },
    update: (value: unknown) => {
      operation = "update";
      payload = value;
      return query;
    },
    delete: () => {
      operation = "delete";
      return query;
    },
    then: (
      resolve: (value: unknown) => unknown,
      reject: (reason: unknown) => unknown,
    ) => Promise.resolve(executeMutation()).then(resolve, reject),
  };

  function filteredRows() {
    const rows = state[table] as Array<Record<string, unknown>>;
    return rows.filter(
      (row) =>
        matches(row, filters) &&
        (query._in ?? []).every(([column, values]: [string, unknown[]]) =>
          values.includes(row[column]),
        ),
    );
  }

  function executeSelect() {
    const rows = filteredRows();
    if (query._order) {
      const { column, ascending } = query._order;
      rows.sort((a, b) => (a[column] < b[column] ? -1 : a[column] > b[column] ? 1 : 0) * (ascending ? 1 : -1));
    }
    return rows.slice(0, query._limit ?? Infinity);
  }

  function executeMutation() {
    const rows = state[table] as Array<Record<string, unknown>>;
    if (
      operation === "select" &&
      table === "turns" &&
      query._selectsHook &&
      state.missingTurnHookColumn
    )
      return {
        data: null,
        error: { code: "42703", message: "column turns.hook does not exist" },
      };
    if (
      operation === "select" &&
      table === "games" &&
      query._selectsFinalResult &&
      state.missingGameFinalResultColumn
    )
      return {
        data: null,
        error: {
          code: "42703",
          message: "column games.final_result does not exist",
        },
      };
    if (operation === "select") return { data: executeSelect(), error: null };
    if (operation === "delete") {
      for (let index = rows.length - 1; index >= 0; index -= 1)
        if (filteredRows().includes(rows[index])) rows.splice(index, 1);
      return { data: null, error: null };
    }
    if (operation === "insert") {
      if (table === "games" && state.gameInsertError)
        return { data: null, error: { message: "legacy foreign key failure" } };
      const inserted = Array.isArray(payload) ? payload : [payload];
      if (
        table === "turns" &&
        inserted.some((value) =>
          rows.some(
            (row) =>
              row.game_id === (value as Record<string, unknown>).game_id &&
              row.turn_number ===
                (value as Record<string, unknown>).turn_number,
          ),
        )
      )
        return { data: null, error: { message: "duplicate key value" } };
      rows.push(...(inserted as Array<Record<string, unknown>>));
    }
    if (operation === "update") {
      for (const row of filteredRows()) Object.assign(row, payload);
    }
    return { data: null, error: null };
  }

  return query;
}

function fakeSupabase() {
  const tableMap = {
    games: "games",
    game_players: "gamePlayers",
    players: "players",
    turns: "turns",
  } as const;
  const recordAtomicAction = async (args: Record<string, any>) => {
    const game = state.games.find((row) => row.id === args.p_game_id);
    if (
      !game ||
      game.owner_id !== args.p_owner_id ||
      game.status !== "ongoing" ||
      game.current_player_id !== args.p_player_id
    )
      return { data: null, error: { message: "game_state_conflict" } };

    const expectedTurnNumber =
      Math.max(
        0,
        ...state.turns
          .filter((row) => row.game_id === args.p_game_id)
          .map((row) => Number(row.turn_number)),
      ) + 1;
    if (
      args.p_action_type !== null &&
      args.p_turn_number !== expectedTurnNumber
    )
      return { data: null, error: { message: "turn_conflict" } };

    if ("p_tile_state" in args) {
      if (JSON.stringify(game.tile_state ?? null) !== JSON.stringify(args.p_expected_tile_state))
        return { data: null, error: { message: "game_state_conflict" } };
      game.tile_state = args.p_tile_state;
      game.bag_empty_confirmed = args.p_tile_state.physicalBagCount === 0;
    }
    Object.assign(game, {
      status: args.p_status,
      board: args.p_board,
      bag: args.p_bag,
      current_player_id: args.p_current_player_id,
      pass_streak: args.p_pass_streak,
      ended_reason: args.p_ended_reason,
      ended_by: args.p_ended_by,
      ended_at: args.p_ended_at,
      final_result: args.p_final_result,
    });
    const membership = state.gamePlayers.find(
      (row) =>
        row.game_id === args.p_game_id && row.player_id === args.p_player_id,
    );
    if (membership) {
      membership.score =
        Number(membership.score ?? 0) + Number(args.p_score ?? 0);
      if (args.p_update_rack) membership.rack = args.p_rack_after;
    }
    if (args.p_final_result) {
      for (const candidate of state.gamePlayers.filter(
        (row) => row.game_id === args.p_game_id,
      )) {
        candidate.score =
          candidate.player_id === args.p_final_result.userPlayerId
            ? args.p_final_result.userScore
            : candidate.player_id === args.p_final_result.opponentPlayerId
              ? args.p_final_result.opponentScore
              : candidate.score;
      }
    }
    if (args.p_action_type !== null)
      state.turns.push({
        id: `turn-${args.p_turn_number}`,
        game_id: args.p_game_id,
        player_id: args.p_player_id,
        turn_number: args.p_turn_number,
        action_type: args.p_action_type,
        move: args.p_move,
        words: args.p_words,
        hook: args.p_hook,
        score: args.p_score,
        board_after: args.p_board_after,
        pass_streak_after: args.p_pass_streak_after,
        created_at: "2026-12-02T00:00:00.000Z",
      });
    return { data: null, error: null };
  };
  return {
    auth: {
      getUser: async () => ({
        data: {
          user: {
            id: ownerId,
            email: "owner@example.com",
            user_metadata: { full_name: "You" },
            app_metadata: { provider: "google" },
          },
        },
        error: null,
      }),
    },
    from: (table: keyof typeof tableMap) => queryFor(tableMap[table]),
    rpc: (_name: string, args: Record<string, any>) => {
      if (state.rpcError)
        return Promise.resolve({ data: null, error: state.rpcError });
      if (state.missingHookRpc && "p_hook" in args)
        return Promise.resolve({
          data: null,
          error: {
            code: "PGRST202",
            message:
              "Could not find the function public.record_annotated_game_action " +
              "with parameter p_hook in the schema cache",
          },
        });
      if (state.missingHookRpc && "p_final_result" in args)
        return Promise.resolve({
          data: null,
          error: {
            code: "PGRST202",
            message:
              "Could not find the function public.record_annotated_game_action " +
              "with parameter p_final_result in the schema cache",
          },
        });
      return recordAtomicAction(args);
    },
  };
}

async function request(
  path: string,
  body?: Record<string, unknown>,
  method = body ? "POST" : "GET",
) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      authorization: "Bearer test-token",
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

beforeAll(async () => {
  vi.stubEnv("OWNER_GOOGLE_EMAIL", "owner@example.com");
  vi.stubEnv("OWNER_GOOGLE_USER_ID", "");
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  server = createServer().listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  state = freshState();
  vi.mocked(getSupabase).mockReturnValue(fakeSupabase() as never);
});

afterAll(() => {
  server.close();
});

describe("private annotated game routes", () => {
  it("creates a game with both memberships and the selected first player", async () => {
    const response = await request("/api/games", {
      opponentName: "Riley",
      firstPlayer: "opponent",
    });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.opponentName).toBe("Riley");
    expect(body.players).toHaveLength(2);
    expect(
      body.players.find((player: any) => player.role === "opponent"),
    ).toMatchObject({
      name: "Riley",
    });
    expect(state.games).toHaveLength(2);
    expect(state.gamePlayers).toHaveLength(4);
    expect(state.gamePlayers.slice(2)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: "user", score: 0 }),
        expect.objectContaining({ role: "opponent", score: 0 }),
      ]),
    );
  });

  it("scopes the game list to the authenticated owner", async () => {
    state.games.push({
      ...state.games[0],
      id: "other-owner-game",
      owner_id: "owner-2",
    });

    const response = await request("/api/games?status=ongoing");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.games.map((game: { id: string }) => game.id)).toEqual([gameId]);
    expect(body.games[0].isPinned).toBe(false);
  });

  it("lists completed games separately from ongoing games", async () => {
    state.games[0].status = "completed";

    const response = await request("/api/games?status=completed");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.games.map((game: { id: string }) => game.id)).toEqual([gameId]);
  });

  it("updates an owner-scoped game pin", async () => {
    const response = await request(
      `/api/games/${gameId}/pin`,
      { pinned: true },
      "PATCH",
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: gameId, isPinned: true });
    expect(state.games[0].is_pinned).toBe(true);
  });

  it("does not load a game belonging to another owner", async () => {
    state.games.push({
      ...state.games[0],
      id: "other-owner-game",
      owner_id: "owner-2",
    });

    const response = await request("/api/games/other-owner-game");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Game not found." });
  });

  it("loads games from deployments without the optional hook column", async () => {
    state.missingTurnHookColumn = true;
    state.turns = [
      {
        id: "turn-1",
        game_id: gameId,
        player_id: userPlayerId,
        turn_number: 1,
        action_type: "pass",
        move: [],
        words: [],
        score: 0,
        board_after: {},
        pass_streak_after: 1,
        created_at: "2026-12-02T00:00:00.000Z",
      },
    ];

    const response = await request(`/api/games/${gameId}`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.turns[0]).toMatchObject({ actionType: "pass", hook: null });
  });

  it("loads games from deployments without the optional final-result column", async () => {
    state.missingGameFinalResultColumn = true;

    const privateResponse = await request(`/api/games/${gameId}`);
    const privateBody = await privateResponse.json();

    expect(privateResponse.status).toBe(200);
    expect(privateBody.finalResult).toBeNull();

    const publicResponse = await request(`/api/public-games/${gameId}`);
    const publicBody = await publicResponse.json();

    expect(publicResponse.status).toBe(200);
    expect(publicBody.finalResult).toBeNull();
  });

  it("keeps play actions working before the hook RPC migration is applied", async () => {
    state.missingHookRpc = true;
    state.games[0].bag = [{ id: "bag-x", letter: "X", points: 8 }];
    state.gamePlayers[0].rack = [
      { id: "rack-a", letter: "A", points: 1 },
      { id: "rack-t", letter: "T", points: 1 },
    ];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [
        { row: 7, col: 7, tileId: "rack-a", letter: "A" },
        { row: 7, col: 8, tileId: "rack-t", letter: "T" },
      ],
    });

    expect(response.status).toBe(200);
    expect(state.turns).toHaveLength(1);
    expect(state.turns[0]).toMatchObject({
      action_type: "play",
      hook: undefined,
    });
  });

  it("saves a rack against the oldest action RPC", async () => {
    state.missingHookRpc = true;
    state.gamePlayers[0].rack = [];
    state.games[0].bag = [{ id: "bag-a", letter: "A", points: 1 }];

    const response = await request(`/api/games/${gameId}/rack`, {
      playerId: userPlayerId,
      tileIds: ["bag-a"],
    });

    expect(response.status).toBe(200);
    expect(state.gamePlayers[0].rack).toEqual([
      { id: "bag-a", letter: "A", points: 1 },
    ]);
    expect(state.turns).toHaveLength(0);
  });

  it("keeps observed opponent plays working before the hook RPC migration is applied", async () => {
    state.missingHookRpc = true;
    state.games[0].current_player_id = opponentPlayerId;
    state.games[0].board = {
      "7,8": { letter: "N", points: 1 },
    };
    state.games[0].bag = [{ id: "bag-i", letter: "I", points: 1 }];
    state.gamePlayers[1].rack = null;

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: opponentPlayerId,
      placements: [{ row: 7, col: 7, tileId: "bag-i", letter: "I" }],
    });

    expect(response.status).toBe(200);
    expect(state.turns).toHaveLength(1);
    expect(state.turns[0]).toMatchObject({
      action_type: "play",
      player_id: opponentPlayerId,
      hook: undefined,
    });
  });

  it("deletes an owner-scoped game and its players", async () => {
    const response = await request(`/api/games/${gameId}`, undefined, "DELETE");

    expect(response.status).toBe(204);
    expect(state.games).toHaveLength(0);
    expect(state.gamePlayers).toHaveLength(0);
    expect(state.turns).toHaveLength(0);
    expect(state.players).toHaveLength(0);

    const repeated = await request(`/api/games/${gameId}`, undefined, "DELETE");
    expect(repeated.status).toBe(204);
  });

  it("cleans up players when game creation fails", async () => {
    state.gameInsertError = true;
    const playerCount = state.players.length;

    const response = await request("/api/games", {
      opponentName: "OAuth Test Opponent",
    });

    expect(response.status).toBe(500);
    expect(state.players).toHaveLength(playerCount);
    expect(state.games).toHaveLength(1);
  });

  it("saves a manually selected user rack without creating a turn", async () => {
    state.gamePlayers[0].rack = [];
    state.games[0].bag = [
      { id: "bag-a", letter: "A", points: 1 },
      { id: "bag-t", letter: "T", points: 1 },
    ];

    const response = await request(`/api/games/${gameId}/rack`, {
      playerId: userPlayerId,
      tileIds: ["bag-a", "bag-t"],
    });

    expect(response.status).toBe(200);
    expect(state.gamePlayers[0].rack).toEqual([
      { id: "bag-a", letter: "A", points: 1 },
      { id: "bag-t", letter: "T", points: 1 },
    ]);
    expect(state.games[0].bag).toHaveLength(0);
    expect(state.turns).toHaveLength(0);
    expect(state.gamePlayers[0].score).toBe(0);
    expect(state.games[0].current_player_id).toBe(userPlayerId);
  });

  it("allows a short rack when the physical bag is confirmed empty", async () => {
    state.games[0].bag = [
      { id: "hidden-a", letter: "A", points: 1 },
      { id: "hidden-b", letter: "B", points: 3 },
    ];
    state.gamePlayers[0].rack = [
      { id: "rack-a", letter: "A", points: 1 },
      { id: "rack-t", letter: "T", points: 1 },
    ];
    state.games[0].board = {
      "7,8": { letter: "T", points: 1 },
    };

    const marked = await request(
      `/api/games/${gameId}/bag-state`,
      {
        playerId: userPlayerId,
        bagEmptyConfirmed: true,
        expectedLastTurnNumber: 0,
      },
      "PATCH",
    );

    expect(marked.status).toBe(200);
    expect(state.games[0].bag_empty_confirmed).toBe(true);

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [{ row: 7, col: 7, tileId: "rack-a", letter: "A" }],
      manualRack: true,
      allowUnknownWords: true,
    });

    expect(response.status).toBe(200);
    expect(state.games[0].bag).toHaveLength(2);
    expect(state.gamePlayers[0].rack).toEqual([
      { id: "rack-t", letter: "T", points: 1 },
    ]);
    expect(state.turns).toHaveLength(1);
  });

  it("requires reconciliation for an untracked saved game and persists the count", async () => {
    state.games[0].tile_state = null;
    state.games[0].bag = Array.from({ length: 8 }, (_, i) => ({ id: "unseen-" + i, letter: "E", points: 1 }));
    state.turns.push({ id: "old-turn", game_id: gameId, player_id: opponentPlayerId,
      turn_number: 1, action_type: "pass", move: [], words: [], score: 0,
      board_after: {}, pass_streak_after: 1, created_at: "2026-12-21T00:00:00Z" });
    const blocked = await request("/api/games/" + gameId + "/actions", { type: "pass", playerId: userPlayerId });
    expect(blocked.status).toBe(409);
    const reconciled = await request("/api/games/" + gameId + "/bag-state", {
      playerId: userPlayerId, bagEmptyConfirmed: false, physicalBagCount: 1, expectedLastTurnNumber: 1,
    }, "PATCH");
    expect(reconciled.status).toBe(200);
    expect((await reconciled.json()).tileState).toEqual({ physicalBagCount: 1, opponentRackCount: 7, initialUserSlots: 0 });
    expect(state.turns).toHaveLength(1);
  });

  it.each([1, 2, 3])("replays endgame fixture %i through the action API", async (index) => {
    const fixture = JSON.parse(readFileSync("docs/edge/endgame-fixtures/game-" + index + ".json", "utf8"));
    const snapshot = fixture.snapshot;
    state.games[0].board = Object.fromEntries(snapshot.board.map((t: any) => [
      t.row + "," + t.col, { letter: t.assignedLetter, points: t.points, ...(t.letter === "?" ? { wildcard: true } : {}) },
    ]));
    state.games[0].bag = [...snapshot.bag, ...snapshot.racks.opponent];
    state.games[0].tile_state = { physicalBagCount: 7, opponentRackCount: snapshot.racks.opponent.length, initialUserSlots: 0 };
    state.games[0].current_player_id = snapshot.nextPlayer === "user" ? userPlayerId : opponentPlayerId;
    state.gamePlayers[0].rack = snapshot.racks.user;
    for (const turn of fixture.turns.filter((t: any) => t.turnNumber >= snapshot.turnNumber)) {
      const response = await request("/api/games/" + gameId + "/actions", {
        type: "play", playerId: turn.player === "user" ? userPlayerId : opponentPlayerId,
        manualRack: turn.player === "user", allowUnknownWords: true,
        ...(turn.player === "user" ? { replacementTileIds: turn.drawn.map((t: any) => t.id) } : {}),
        observedRackEmpty: turn.player === "opponent" && turn.opponentRackCount === 0,
        placements: turn.placements.map((t: any) => ({
          row: t.row, col: t.col, tileId: t.id, letter: t.assignedLetter, wildcard: t.letter === "?",
        })),
      });
      expect(response.status, "turn " + turn.turnNumber).toBe(200);
      const body = await response.json();
      expect(body.tileState.physicalBagCount).toBe(turn.bagAfter);
      expect(body.tileState.opponentRackCount).toBe(turn.opponentRackCount);
      expect(body.bag.length).toBe(turn.unseenCount);
      expect(body.players.find((p: any) => p.role === "user").rack.length).toBe(turn.userRackCount);
    }
  });

  it.each(["user", "opponent"] as const)("tracks the last physical tile when %s plays first", async (first) => {
    const tile = (id: string, letter: string) => ({ id, letter, points: 1 });
    const userRack = [tile("u-a", "A"), tile("u-t", "T"), ...Array.from({ length: 5 }, (_, i) => tile("u-" + i, "E"))];
    const unseen = [tile("o-a", "A"), tile("o-t", "T"), ...Array.from({ length: 6 }, (_, i) => tile("o-" + i, "E"))];
    state.games[0].bag = unseen;
    state.games[0].tile_state = { physicalBagCount: 1, opponentRackCount: 7, initialUserSlots: 0 };
    state.games[0].current_player_id = first === "user" ? userPlayerId : opponentPlayerId;
    state.gamePlayers[0].rack = userRack;
    const firstTiles = first === "user" ? userRack : unseen;
    const response = await request("/api/games/" + gameId + "/actions", {
      type: "play", playerId: state.games[0].current_player_id,
      manualRack: first === "user", allowUnknownWords: true,
      ...(first === "user" ? { replacementTileIds: ["o-0"] } : {}),
      placements: firstTiles.slice(0, 2).map((t, i) => ({ row: 7, col: 7 + i, tileId: t.id, letter: t.letter })),
    });
    expect(response.status).toBe(200);
    expect(state.games[0].tile_state).toEqual({
      physicalBagCount: 0, opponentRackCount: first === "user" ? 7 : 6, initialUserSlots: 0,
    });
    expect(state.games[0].bag_empty_confirmed).toBe(true);
    const nextPlayer = first === "user" ? opponentPlayerId : userPlayerId;
    const nextTile = first === "user" ? unseen[1] : userRack[2];
    const next = await request("/api/games/" + gameId + "/actions", {
      type: "play", playerId: nextPlayer, manualRack: first !== "user", allowUnknownWords: true,
      placements: [{ row: 7, col: 9, tileId: nextTile.id, letter: nextTile.letter }],
    });
    expect(next.status).toBe(200);
    const reloaded = await (await request("/api/games/" + gameId)).json();
    expect(reloaded.tileState.physicalBagCount).toBe(0);
    expect(reloaded.bagEmptyConfirmed).toBe(true);
  });

  it("rejects duplicate or foreign rack tiles without changing state", async () => {
    const originalBag = [{ id: "bag-a", letter: "A", points: 1 }];
    state.games[0].bag = originalBag;
    state.gamePlayers[0].rack = [];

    const duplicate = await request(`/api/games/${gameId}/rack`, {
      playerId: userPlayerId,
      tileIds: ["bag-a", "bag-a"],
    });
    const foreign = await request(`/api/games/${gameId}/rack`, {
      playerId: userPlayerId,
      tileIds: ["missing"],
    });

    expect(duplicate.status).toBe(422);
    expect(foreign.status).toBe(422);
    expect(state.games[0].bag).toEqual(originalBag);
    expect(state.gamePlayers[0].rack).toEqual([]);
  });

  it("rejects a rack draft from a different turn even for the current player", async () => {
    const originalBag = [{ id: "bag-a", letter: "A", points: 1 }];
    const originalRack = [{ id: "rack-e", letter: "E", points: 1 }];
    state.games[0].bag = originalBag;
    state.gamePlayers[0].rack = originalRack;

    const response = await request(`/api/games/${gameId}/rack`, {
      playerId: userPlayerId,
      expectedLastTurnNumber: 5,
      tileIds: [originalBag[0].id],
    });

    expect(response.status).toBe(409);
    expect(state.games[0].bag).toEqual(originalBag);
    expect(state.gamePlayers[0].rack).toEqual(originalRack);
    expect(state.turns).toHaveLength(0);
  });

  it("warns for a word missing from both lists and allows confirmation", async () => {
    state.games[0].bag = [];
    state.gamePlayers[0].rack = [
      { id: "rack-x", letter: "X", points: 8 },
      { id: "rack-q", letter: "Q", points: 10 },
      { id: "rack-j", letter: "J", points: 8 },
    ];
    const placements = [
      { row: 7, col: 7, tileId: "rack-x", letter: "X" },
      { row: 7, col: 8, tileId: "rack-q", letter: "Q" },
      { row: 7, col: 9, tileId: "rack-j", letter: "J" },
    ];

    const warning = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements,
      manualRack: true,
    });

    expect(warning.status).toBe(409);
    expect(await warning.json()).toMatchObject({
      code: "dictionary_warning",
      invalidWords: ["XQJ"],
    });
    expect(state.turns).toHaveLength(0);

    const confirmed = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements,
      manualRack: true,
      allowUnknownWords: true,
    });

    expect(confirmed.status).toBe(200);
    expect(state.turns).toHaveLength(1);
  });

  it("saves DO with S and O drawn from the bag after a manual rack selection", async () => {
    const tile = (letter: string, index: number) => ({
      id: `rack-${index}`, letter, points: letter === "D" ? 2 : 1,
    });
    const rack = [..."RELODAE"].map(tile);
    const bag = [
      { id: "bag-s", letter: "S", points: 1 },
      { id: "bag-o", letter: "O", points: 1 },
      ...Array.from({ length: 91 }, (_, i) => ({ id: `unseen-${i}`, letter: "E", points: 1 })),
    ];
    state.gamePlayers[0].rack = rack;
    state.games[0].bag = bag;
    state.games[0].tile_state = { physicalBagCount: 86, opponentRackCount: 7, initialUserSlots: 0 };
    const input = {
      type: "play", playerId: userPlayerId, manualRack: true,
      placements: [
        { row: 7, col: 7, tileId: rack[4].id, letter: "D" },
        { row: 8, col: 7, tileId: rack[3].id, letter: "O" },
      ],
    };
    const needsDraw = await request(`/api/games/${gameId}/actions`, input);
    expect(needsDraw.status).toBe(409);
    expect(await needsDraw.json()).toMatchObject({ code: "replenishment_required", replacementCount: 2 });
    const saved = await request(`/api/games/${gameId}/actions`, {
      ...input, replacementTileIds: ["bag-s", "bag-o"],
    });
    expect(saved.status).toBe(200);
    expect(state.gamePlayers[0].rack).toEqual([
      ...rack.filter((_, i) => i !== 3 && i !== 4), bag[0], bag[1],
    ]);
    expect(state.games[0].tile_state).toEqual({
      physicalBagCount: 84, opponentRackCount: 7, initialUserSlots: 0,
    });
    expect(state.turns).toHaveLength(1);
    expect(state.turns[0].words).toEqual(["DO"]);
  });

  it("returns a JSON conflict when persistence rejects a stale turn", async () => {
    state.rpcError = { message: "turn_conflict: expected turn number 2" };
    const response = await request(`/api/games/${gameId}/actions`, {
      type: "pass", playerId: userPlayerId,
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("Reload") });
    expect(state.turns).toHaveLength(0);
  });

  it("checks the word before requiring manual replenishment", async () => {
    state.games[0].bag = [
      { id: "bag-a", letter: "A", points: 1 },
      { id: "bag-b", letter: "B", points: 3 },
    ];
    state.gamePlayers[0].rack = [
      { id: "rack-x", letter: "X", points: 8 },
      { id: "rack-q", letter: "Q", points: 10 },
      { id: "rack-j", letter: "J", points: 8 },
    ];
    const placements = [
      { row: 7, col: 7, tileId: "rack-x", letter: "X" },
      { row: 7, col: 8, tileId: "rack-q", letter: "Q" },
      { row: 7, col: 9, tileId: "rack-j", letter: "J" },
    ];

    const warning = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements,
      manualRack: true,
    });
    expect(warning.status).toBe(409);
    expect((await warning.json()).code).toBe("dictionary_warning");

    const needsRack = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements,
      manualRack: true,
      allowUnknownWords: true,
    });
    expect(needsRack.status).toBe(409);
    expect(await needsRack.json()).toMatchObject({
      code: "replenishment_required",
      replacementCount: 2,
    });
    expect(state.turns).toHaveLength(0);

    const confirmed = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements,
      manualRack: true,
      allowUnknownWords: true,
      replacementTileIds: ["bag-a", "bag-b"],
    });
    expect(confirmed.status).toBe(200);
    expect(state.turns).toHaveLength(1);
    expect(state.gamePlayers[0].rack).toHaveLength(2);
    expect(state.games[0].current_player_id).toBe(opponentPlayerId);
  });

  it("consumes observed opponent tiles from the bag when they are placed", async () => {
    state.games[0].current_player_id = opponentPlayerId;
    state.games[0].bag = [
      { id: "bag-a", letter: "A", points: 1 },
      { id: "bag-t", letter: "T", points: 1 },
    ];
    state.gamePlayers[1].rack = null;

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: opponentPlayerId,
      placements: [
        { row: 7, col: 7, tileId: "bag-a", letter: "A" },
        { row: 7, col: 8, tileId: "bag-t", letter: "T" },
      ],
      manualRack: true,
    });

    expect(response.status).toBe(200);
    expect(state.games[0].bag).toHaveLength(0);
    expect(state.games[0].current_player_id).toBe(userPlayerId);
    expect(state.games[0].board).toEqual({
      "7,7": { letter: "A", points: 1 },
      "7,8": { letter: "T", points: 1 },
    });
    expect(state.gamePlayers[1].score).toBe(4);
    expect(state.turns[0]).toMatchObject({
      player_id: opponentPlayerId,
      action_type: "play",
      words: ["AT"],
      hook: null,
      score: 4,
    });
  });

  it("reports an inventory conflict for an opponent tile that is no longer available", async () => {
    state.games[0].current_player_id = opponentPlayerId;
    state.games[0].bag = [{ id: "bag-t", letter: "T", points: 1 }];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: opponentPlayerId,
      expectedLastTurnNumber: 0,
      placements: [
        { row: 7, col: 7, tileId: "spent-a", letter: "A" },
        { row: 7, col: 8, tileId: "bag-t", letter: "T" },
      ],
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: "tile_inventory_changed",
    });
    expect(state.games[0].bag).toEqual([
      { id: "bag-t", letter: "T", points: 1 },
    ]);
    expect(state.turns).toHaveLength(0);
  });

  it("treats opponent plays as observed even when a stale rack is persisted", async () => {
    state.games[0].current_player_id = opponentPlayerId;
    state.games[0].board = {
      "7,8": { letter: "N", points: 1 },
    };
    state.games[0].bag = [{ id: "bag-i", letter: "I", points: 1 }];
    state.gamePlayers[1].rack = [
      { id: "stale-rack-n", letter: "N", points: 1 },
    ];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: opponentPlayerId,
      placements: [{ row: 7, col: 7, tileId: "bag-i", letter: "I" }],
      manualRack: true,
    });

    expect(response.status).toBe(200);
    expect(state.games[0].bag).toHaveLength(0);
    expect(state.games[0].current_player_id).toBe(userPlayerId);
    expect(state.gamePlayers[1].rack).toEqual([
      { id: "stale-rack-n", letter: "N", points: 1 },
    ]);
  });

  it("replenishes a manually exchanged rack before ending the turn", async () => {
    state.games[0].bag = Array.from({ length: 7 }, (_, index) => ({
      id: `bag-${index}`,
      letter: "A",
      points: 1,
    }));

    const needsRack = await request(`/api/games/${gameId}/actions`, {
      type: "exchange",
      playerId: userPlayerId,
      tileIds: ["rack-a"],
      manualRack: true,
    });

    expect(needsRack.status).toBe(409);
    expect(await needsRack.json()).toMatchObject({
      code: "replenishment_required",
      replacementCount: 1,
    });
    expect(state.turns).toHaveLength(0);

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "exchange",
      playerId: userPlayerId,
      tileIds: ["rack-a"],
      manualRack: true,
      replacementTileIds: ["bag-0"],
    });

    expect(response.status).toBe(200);
    expect(state.gamePlayers[0].rack).toHaveLength(1);
    expect(state.games[0].bag).toHaveLength(7);
    expect(state.turns).toHaveLength(1);
  });

  it("rejects actions for a completed game", async () => {
    state.games[0].status = "completed";

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "pass",
      playerId: userPlayerId,
    });

    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("already completed");
  });

  it("warns before the fourth consecutive pass", async () => {
    state.games[0].pass_streak = 3;
    state.games[0].bag = [];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "pass",
      playerId: userPlayerId,
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: "pass_deadlock_warning",
    });
    expect(state.turns).toHaveLength(0);
  });

  it("records the confirmed fourth pass as a terminal turn", async () => {
    state.games[0].pass_streak = 3;
    state.games[0].bag = [];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "pass",
      playerId: userPlayerId,
      confirmEnd: true,
    });

    expect(response.status).toBe(200);
    expect(state.games[0]).toMatchObject({
      status: "completed",
      ended_reason: "pass_deadlock",
      pass_streak: 4,
    });
    expect(state.games[0].final_result).toMatchObject({
      kind: "normal",
      userScore: -1,
      opponentScore: 1,
      winnerPlayerId: opponentPlayerId,
    });
    expect(state.gamePlayers[0].score).toBe(-1);
    expect(state.gamePlayers[1].score).toBe(1);
    expect(state.turns[0]).toMatchObject({
      turn_number: 1,
      action_type: "pass",
      pass_streak_after: 4,
    });
  });

  it("records a valid play and updates the acting rack", async () => {
    state.games[0].bag = [
      { id: "bag-a", letter: "A", points: 1 },
      { id: "bag-b", letter: "B", points: 3 },
    ];
    state.gamePlayers[0].rack = [
      { id: "rack-a", letter: "A", points: 1 },
      { id: "rack-t", letter: "T", points: 1 },
    ];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [
        { row: 7, col: 7, tileId: "rack-a", letter: "A" },
        { row: 7, col: 8, tileId: "rack-t", letter: "T" },
      ],
    });

    expect(response.status).toBe(200);
    expect(state.games[0]).toMatchObject({
      current_player_id: opponentPlayerId,
      pass_streak: 0,
    });
    expect(state.gamePlayers[0].rack).toHaveLength(2);
    expect(state.gamePlayers[0].score).toBe(4);
    expect(state.turns[0]).toMatchObject({
      turn_number: 1,
      player_id: userPlayerId,
      action_type: "play",
      words: ["AT"],
      score: 4,
    });
  });

  it("saves alternating user and opponent turns", async () => {
    state.games[0].bag = [
      { id: "bag-b", letter: "B", points: 3 },
      { id: "bag-c", letter: "C", points: 3 },
      { id: "bag-e", letter: "E", points: 1 },
      { id: "bag-f", letter: "F", points: 4 },
    ];
    state.gamePlayers[0].rack = [
      { id: "rack-a", letter: "A", points: 1 },
      { id: "rack-t", letter: "T", points: 1 },
    ];

    const userTurn = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [
        { row: 7, col: 7, tileId: "rack-a", letter: "A" },
        { row: 7, col: 8, tileId: "rack-t", letter: "T" },
      ],
    });
    const opponentTurn = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: opponentPlayerId,
      placements: [{ row: 7, col: 9, tileId: "bag-e", letter: "E" }],
    });

    expect(userTurn.status).toBe(200);
    expect(opponentTurn.status).toBe(200);
    const userBody = await userTurn.json();
    const opponentBody = await opponentTurn.json();
    expect(
      userBody.players.find((player: any) => player.role === "user").score,
    ).toBe(4);
    expect(
      opponentBody.players.find((player: any) => player.role === "opponent")
        .score,
    ).toBeGreaterThan(0);
    expect(state.gamePlayers[0].score).toBe(4);
    expect(state.gamePlayers[1].score).toBeGreaterThan(0);
    expect(state.games[0].current_player_id).toBe(userPlayerId);
    expect(state.turns).toHaveLength(2);
  });

  it("persists the hook string for a confirmed play", async () => {
    state.games[0].board = {
      "7,8": { letter: "N", points: 1 },
    };
    state.gamePlayers[0].rack = [{ id: "rack-i", letter: "I", points: 1 }];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [{ row: 7, col: 7, tileId: "rack-i", letter: "I" }],
    });

    expect(response.status).toBe(200);
    expect(state.turns[0]).toMatchObject({
      words: ["IN"],
      hook: "N",
    });

    const reopened = await request(`/api/games/${gameId}`);
    const body = await reopened.json();
    expect(reopened.status).toBe(200);
    expect(body.turns[0]).toMatchObject({ hook: "N" });
  });

  it("persists hooks for confirmed opponent plays too", async () => {
    state.games[0].current_player_id = opponentPlayerId;
    state.games[0].board = {
      "7,8": { letter: "N", points: 1 },
    };
    state.games[0].bag = [{ id: "bag-i", letter: "I", points: 1 }];
    state.gamePlayers[1].rack = null;

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: opponentPlayerId,
      placements: [{ row: 7, col: 7, tileId: "bag-i", letter: "I" }],
    });

    expect(response.status).toBe(200);
    expect(state.turns[0]).toMatchObject({
      player_id: opponentPlayerId,
      hook: "N",
    });
  });

  it("saves the played line before its perpendicular hook", async () => {
    state.games[0].board = {
      "6,5": { letter: "S", points: 1 },
    };
    state.games[0].bag = [];
    state.gamePlayers[0].rack = [
      { id: "rack-b", letter: "B", points: 3 },
      { id: "rack-e", letter: "E", points: 1 },
    ];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [
        { row: 7, col: 4, tileId: "rack-b", letter: "B" },
        { row: 7, col: 5, tileId: "rack-e", letter: "E" },
      ],
      allowUnknownWords: true,
    });

    expect(response.status).toBe(200);
    expect(state.turns[0]).toMatchObject({
      words: ["BE", "SE"],
      hook: "SE",
    });

    const reopened = await request(`/api/games/${gameId}`);
    const body = await reopened.json();
    expect(reopened.status).toBe(200);
    expect(body.turns[0]).toMatchObject({
      words: ["BE", "SE"],
      hook: "SE",
    });
  });

  it("canonicalizes the word order of an older saved turn on load", async () => {
    const boardAfter = {
      "6,5": { letter: "S", points: 1 },
      "7,4": { letter: "B", points: 3 },
      "7,5": { letter: "E", points: 1 },
    };
    state.games[0].board = boardAfter;
    state.turns = [
      {
        id: "turn-1",
        game_id: gameId,
        player_id: userPlayerId,
        turn_number: 1,
        action_type: "play",
        move: [
          { row: 7, col: 4, tileId: "rack-b", letter: "B" },
          { row: 7, col: 5, tileId: "rack-e", letter: "E" },
        ],
        words: ["SE", "BE"],
        hook: "SE",
        score: 12,
        board_after: boardAfter,
        pass_streak_after: 0,
        created_at: "2026-12-02T00:00:00.000Z",
      },
    ];

    const response = await request(`/api/games/${gameId}`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.turns[0]).toMatchObject({
      words: ["BE", "SE"],
      hook: "SE",
    });
  });

  it("normalizes an older one-tile hook to the existing anchor letter", async () => {
    const boardAfter = {
      "6,5": { letter: "S", points: 1 },
      "7,5": { letter: "E", points: 1 },
    };
    state.games[0].board = boardAfter;
    state.turns = [
      {
        id: "turn-1",
        game_id: gameId,
        player_id: userPlayerId,
        turn_number: 1,
        action_type: "play",
        move: [{ row: 7, col: 5, tileId: "rack-e", letter: "E" }],
        words: ["SE"],
        hook: "SE",
        score: 2,
        board_after: boardAfter,
        pass_streak_after: 0,
        created_at: "2026-12-02T00:00:00.000Z",
      },
    ];

    const response = await request(`/api/games/${gameId}`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.turns[0]).toMatchObject({ words: ["SE"], hook: "S" });
  });

  it("records an exchange and draws replacement tiles", async () => {
    state.games[0].bag = Array.from({ length: 7 }, (_, index) => ({
      id: `bag-${index}`,
      letter: "A",
      points: 1,
    }));

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "exchange",
      playerId: userPlayerId,
      tileIds: ["rack-a"],
    });

    expect(response.status).toBe(200);
    expect(state.games[0]).toMatchObject({
      current_player_id: opponentPlayerId,
      pass_streak: 0,
    });
    expect(state.gamePlayers[0].rack).toHaveLength(1);
    expect(state.turns[0]).toMatchObject({
      turn_number: 1,
      action_type: "exchange",
      score: 0,
    });
  });

  it("restores the saved move when the game is reopened", async () => {
    state.games[0].bag = [
      { id: "bag-a", letter: "A", points: 1 },
      { id: "bag-b", letter: "B", points: 3 },
    ];
    state.gamePlayers[0].rack = [
      { id: "rack-a", letter: "A", points: 1 },
      { id: "rack-t", letter: "T", points: 1 },
    ];

    const saved = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [
        { row: 7, col: 7, tileId: "rack-a", letter: "A" },
        { row: 7, col: 8, tileId: "rack-t", letter: "T" },
      ],
    });
    expect(saved.status).toBe(200);
    const savedBody = await saved.json();
    expect(
      savedBody.players.find((player: any) => player.role === "user").score,
    ).toBe(4);

    const reopened = await request(`/api/games/${gameId}`);
    const body = await reopened.json();

    expect(reopened.status).toBe(200);
    expect(body.currentPlayerId).toBe(opponentPlayerId);
    expect(body.board).toEqual({
      "7,7": { letter: "A", points: 1 },
      "7,8": { letter: "T", points: 1 },
    });
    expect(body.turns[0]).toMatchObject({
      playerId: userPlayerId,
      playerName: "You",
      turnNumber: 1,
      actionType: "play",
      words: ["AT"],
      score: 4,
    });
  });

  it("ends after a play empties the bag and acting rack", async () => {
    state.games[0].bag = [];
    state.gamePlayers[0].rack = [
      { id: "rack-a", letter: "A", points: 1 },
      { id: "rack-t", letter: "T", points: 1 },
    ];

    const response = await request(`/api/games/${gameId}/actions`, {
      type: "play",
      playerId: userPlayerId,
      placements: [
        { row: 7, col: 7, tileId: "rack-a", letter: "A" },
        { row: 7, col: 8, tileId: "rack-t", letter: "T" },
      ],
    });

    expect(response.status).toBe(200);
    expect(state.games[0]).toMatchObject({
      status: "completed",
      ended_reason: "empty_bag_and_rack",
    });
  });

  it("ends a game by resignation without creating a turn", async () => {
    const response = await request(`/api/games/${gameId}/actions`, {
      type: "resign",
      playerId: userPlayerId,
    });

    expect(response.status).toBe(200);
    expect(state.games[0]).toMatchObject({
      status: "completed",
      ended_reason: "resigned",
      ended_by: userPlayerId,
    });
    expect(state.games[0].final_result).toMatchObject({
      kind: "resignation",
      winnerPlayerId: opponentPlayerId,
      userScore: 0,
      opponentScore: 0,
    });
    expect(state.turns).toHaveLength(0);
  });

  it("does not append a duplicate turn from a repeated stale submission", async () => {
    const action = { type: "pass", playerId: userPlayerId } as const;
    expect((await request(`/api/games/${gameId}/actions`, action)).status).toBe(
      200,
    );

    const repeated = await request(`/api/games/${gameId}/actions`, action);

    expect(repeated.status).toBe(409);
    expect(state.turns).toHaveLength(1);
    expect(state.turns[0]).toMatchObject({
      turn_number: 1,
      action_type: "pass",
    });
  });
});

describe("public annotated game routes", () => {
  it("loads game detail without owner authentication", async () => {
    const response = await request(`/api/public-games/${gameId}`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.id).toBe(gameId);
    expect(body.players).toHaveLength(2);
  });

  it("limits public game lists to five read-only summaries", async () => {
    for (let index = 0; index < 6; index += 1)
      state.games.push({ ...state.games[0], id: `public-${index}` });
    const response = await request("/api/public-games?status=ongoing");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.games).toHaveLength(5);
    expect(body.games[0].isPinned).toBe(false);
  });
});
