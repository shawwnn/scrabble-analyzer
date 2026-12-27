import { randomUUID } from "node:crypto";
import { Router, type RequestHandler, type Response } from "express";
import { getSupabase } from "../db/supabase.js";
import { checkWordsInDictionaries } from "../lib/dictionary.js";
import type {
  CreateGameInput,
  GameActionInput,
  GameBagStateInput,
  GameEndReason,
  GameFinalResult,
} from "@shared/game";
import { tilePoints } from "../../shared/tiles.js";
import {
  normalizeBoard,
  validateMove,
  type Board,
  type BoardTile,
} from "../game/rules.js";
import { getWordsFromMove } from "../game/words.js";
import { serializeHookWords } from "../game/hooks.js";
import type { RequestAuth } from "../auth/request-auth.js";
import {
  drawableBagCount,
  nextPassStreak,
  passWouldEndGame,
  playEndsWithEmptyRack,
} from "../game/action-rules.js";
import { createTileBag, drawTiles, shuffleTiles } from "../game/tile-bag.js";
import { advanceTileState, enterInitialUserTiles, newGameTileState, reconcileTileState, validTileState, type GameTileState } from "../../shared/game-tile-state.js";
import { settleGameEnd } from "../../shared/game-settlement.js";

const router: Router = Router();

type RackTile = {
  id: string;
  letter: string;
  points: number;
  wildcard?: boolean;
};
type GameRow = {
  id: string;
  status: string;
  dictionary: string;
  opponent_name: string;
  current_player_id: string | null;
  board: Board;
  bag: RackTile[];
  pass_streak: number;
  ended_reason: string | null;
  ended_by: string | null;
  ended_at: string | null;
  final_result: GameFinalResult | null;
  bag_empty_confirmed?: boolean | null;
  tile_state?: GameTileState | null;
};
type GamePlayerRow = {
  player_id: string;
  role: "user" | "opponent";
  score: number;
  rack: RackTile[] | null;
  turn_order: number;
};
type SavedTurnRow = {
  id: string;
  player_id: string;
  turn_number: number;
  action_type: "play" | "exchange" | "pass";
  move: unknown;
  words: unknown;
  hook: string | null;
  score: number;
  board_after: unknown;
  rack_before?: unknown;
  pass_streak_after: number;
  created_at: string;
};

const keyFor = (row: number, col: number) => `${row},${col}`;
const isRackTile = (value: unknown): value is RackTile => {
  if (!value || typeof value !== "object") return false;
  const tile = value as Record<string, unknown>;
  return typeof tile.id === "string" && typeof tile.letter === "string";
};

function createFinalResult(
  game: Awaited<ReturnType<typeof loadGame>> & object,
  kind: "normal" | "resignation",
  override?: { playerId: string; score: number; rack: RackTile[] | null },
  resigningPlayerId?: string,
) {
  const user = game.players.find((player) => player.role === "user");
  const opponent = game.players.find((player) => player.role === "opponent");
  if (!user || !opponent) return null;

  return settleGameEnd({
    kind,
    resigningPlayerId,
    user: {
      id: user.id,
      score: override?.playerId === user.id ? override.score : user.score,
      rack: override?.playerId === user.id ? override.rack : user.rack,
    },
    opponent: {
      id: opponent.id,
      score:
        override?.playerId === opponent.id ? override.score : opponent.score,
      rack: override?.playerId === opponent.id ? override.rack :
        game.tileState?.physicalBagCount === 0 && game.tileState.initialUserSlots === 0
          ? game.bag : opponent.rack,
    },
  }).result;
}

/**
 * Older turns may have stored cross-words before the word on the placement
 * line. Reconstruct the validated words from the saved board snapshot and
 * placement coordinates so reopening a game uses the same canonical order as
 * a newly submitted move.
 */
function canonicalizeSavedTurnWords(
  value: unknown,
  move: unknown,
  boardAfter: Board,
): string[] {
  const savedWords = Array.isArray(value)
    ? value.filter((word): word is string => typeof word === "string")
    : [];
  if (!savedWords.length || !Array.isArray(move)) return savedWords;

  const placedKeys = getPlacementKeys(move);
  if (!placedKeys.size) return savedWords;

  const moveTiles = Object.entries(boardAfter).map(([key, tile]) => ({
    key,
    letter: tile.letter,
    tile: placedKeys.has(key) ? { ...tile, pending: true } : tile,
  }));
  const collectedWords = getWordsFromMove(moveTiles).map(({ word }) => word);
  if (!collectedWords.length) return savedWords;

  // The board snapshot and placement coordinates are the authoritative
  // representation. This also repairs an older row that stored only rack
  // letters or used the old cross-word-first ordering.
  return collectedWords;
}

function canonicalizeSavedTurnHook(
  value: unknown,
  move: unknown,
  boardAfter: Board,
  savedWords: readonly string[],
): string | null {
  const savedHook = typeof value === "string" ? value : null;
  const placedKeys = getPlacementKeys(move);
  if (placedKeys.size !== 1) return savedHook;

  const boardBefore = Object.fromEntries(
    Object.entries(boardAfter).filter(([key]) => !placedKeys.has(key)),
  ) as Board;
  return (
    serializeHookWords(boardBefore, boardAfter, move, savedWords) ?? savedHook
  );
}

function getPlacementKeys(move: unknown): Set<string> {
  if (!Array.isArray(move)) return new Set();

  return new Set(
    move.flatMap((placement) => {
      if (!placement || typeof placement !== "object") return [];
      const data = placement as Record<string, unknown>;
      return Number.isInteger(data.row) &&
        Number.isInteger(data.col) &&
        Number(data.row) >= 0 &&
        Number(data.row) <= 14 &&
        Number(data.col) >= 0 &&
        Number(data.col) <= 14
        ? [keyFor(Number(data.row), Number(data.col))]
        : [];
    }),
  );
}

function ownerId(res: Response): string {
  const auth = res.locals.auth as RequestAuth | undefined;
  if (!auth?.user.id) throw new Error("Authenticated user is missing.");
  return auth.user.id;
}

function displayName(auth: RequestAuth): string {
  return (
    String(
      auth.user.user_metadata?.full_name ??
        auth.user.user_metadata?.name ??
        auth.user.email ??
        "You",
    ).trim() || "You"
  );
}

function isMissingColumnError(
  error: unknown,
  table: string,
  column: string,
): boolean {
  if (!error || typeof error !== "object") return false;
  const details = error as Record<string, unknown>;
  const message = [details.code, details.message, details.details]
    .filter((value): value is string => typeof value === "string")
    .join(" ")
    .toLowerCase();
  return (
    details.code === "42703" &&
    message.includes(table.toLowerCase()) &&
    message.includes(column.toLowerCase())
  );
}

async function loadGameTurns(gameId: string, includeRack = false): Promise<SavedTurnRow[]> {
  const supabase = getSupabase();
  const turnsWithHooks = await supabase
    .from("turns")
    .select(
      "id,player_id,turn_number,action_type,move,words,hook,score,board_after,pass_streak_after,created_at" +
        (includeRack ? ",rack_before" : ""),
    )
    .eq("game_id", gameId)
    .order("turn_number", { ascending: false });

  if (!turnsWithHooks.error)
    return (turnsWithHooks.data ?? []) as unknown as SavedTurnRow[];
  if (includeRack && isMissingColumnError(turnsWithHooks.error, "turns", "rack_before"))
    return loadGameTurns(gameId, false);
  if (!isMissingColumnError(turnsWithHooks.error, "turns", "hook"))
    throw turnsWithHooks.error;

  // Keep older deployments readable until the optional hook-column migration
  // has been applied. Hook annotations are simply unavailable in that mode.
  const legacyTurns = await supabase
    .from("turns")
    .select(
      "id,player_id,turn_number,action_type,move,words,score,board_after,pass_streak_after,created_at",
    )
    .eq("game_id", gameId)
    .order("turn_number", { ascending: false });
  if (legacyTurns.error) throw legacyTurns.error;

  return ((legacyTurns.data ?? []) as Omit<SavedTurnRow, "hook">[]).map(
    (turn) => ({ ...turn, hook: null }),
  );
}

function normalizedCreateInput(value: unknown): Required<CreateGameInput> {
  const input = (value ?? {}) as CreateGameInput;
  const opponentName =
    typeof input.opponentName === "string"
      ? input.opponentName.trim().slice(0, 80)
      : "Opponent";
  return {
    opponentName: opponentName || "Opponent",
    firstPlayer: input.firstPlayer === "opponent" ? "opponent" : "user",
    // Kept for compatibility with the existing database column. New games
    // validate against both word lists and no longer expose this choice.
    dictionary: "TWL",
  };
}

async function cleanupCreatedGame(gameId: string, playerIds: string[]) {
  const supabase = getSupabase();
  const { error: gameCleanupError } = await supabase
    .from("games")
    .delete()
    .eq("id", gameId);
  if (gameCleanupError)
    console.error("Unable to clean up failed game", gameCleanupError);

  const { error: playersCleanupError } = await supabase
    .from("players")
    .delete()
    .in("id", playerIds);
  if (playersCleanupError)
    console.error(
      "Unable to clean up failed game players",
      playersCleanupError,
    );
}

async function loadGame(gameId: string, currentOwnerId?: string) {
  let includeFinalResult = true;
  let includeBagEmptyConfirmed = true;
  let includeTileState = true;
  const readGame = () => {
    let gameQuery = getSupabase()
      .from("games")
      .select(
        "id,status,dictionary,opponent_name,current_player_id,board,bag," +
          "pass_streak,ended_reason,ended_by,ended_at" +
          (includeFinalResult ? ",final_result" : "") +
          (includeBagEmptyConfirmed ? ",bag_empty_confirmed" : "") +
          (includeTileState ? ",tile_state" : ""),
      )
      .eq("id", gameId);
    if (currentOwnerId) gameQuery = gameQuery.eq("owner_id", currentOwnerId);
    return gameQuery.maybeSingle();
  };

  let gameResult = await readGame();
  for (let attempt = 0; gameResult.error && attempt < 3; attempt += 1) {
    if (
      includeFinalResult &&
      isMissingColumnError(gameResult.error, "games", "final_result")
    ) {
      includeFinalResult = false;
    } else if (
      includeBagEmptyConfirmed &&
      isMissingColumnError(gameResult.error, "games", "bag_empty_confirmed")
    ) {
      includeBagEmptyConfirmed = false;
    } else if (includeTileState && isMissingColumnError(gameResult.error, "games", "tile_state")) {
      includeTileState = false;
    } else {
      break;
    }
    gameResult = await readGame();
  }
  const { data: gameData, error: gameError } = gameResult;
  if (gameError) throw gameError;
  if (!gameData) return null;
  const game = {
    ...(gameData as unknown as Omit<GameRow, "final_result">),
    final_result:
      (gameData as unknown as Partial<Pick<GameRow, "final_result">>)
        .final_result ?? null,
  } as GameRow;

  const { data: membershipData, error: membershipError } = await getSupabase()
    .from("game_players")
    .select("player_id,role,score,rack,turn_order")
    .eq("game_id", gameId)
    .order("turn_order");
  if (membershipError) throw membershipError;
  const memberships = (membershipData ?? []) as GamePlayerRow[];
  const playerIds = memberships.map(({ player_id }) => player_id);
  const names = new Map<string, string>();
  if (playerIds.length) {
    const { data: players, error: playersError } = await getSupabase()
      .from("players")
      .select("id,name")
      .in("id", playerIds);
    if (playersError) throw playersError;
    for (const player of players ?? [])
      names.set(player.id as string, player.name as string);
  }

  const turns = await loadGameTurns(gameId, Boolean(currentOwnerId));
  const bag = Array.isArray(game.bag) ? game.bag.filter(isRackTile) : [];

  return {
    id: game.id,
    status: game.status,
    dictionary: game.dictionary,
    currentPlayerId: game.current_player_id,
    bagEmptyConfirmed: Boolean(game.bag_empty_confirmed),
    tileState: game.tile_state ?? null,
    needsTileStateReconciliation: includeTileState && Object.prototype.hasOwnProperty.call(game, "tile_state") &&
      !game.tile_state && !game.bag_empty_confirmed && turns.length > 0,
    passStreak: game.pass_streak,
    endedReason: game.ended_reason,
    endedBy: game.ended_by,
    endedAt: game.ended_at,
    finalResult: game.final_result ?? null,
    opponentName: game.opponent_name,
    board: normalizeBoard(game.board ?? {}),
    bag,
    bagCount: bag.length,
    players: memberships.map((membership) => ({
      id: membership.player_id,
      role: membership.role,
      name: names.get(membership.player_id) ?? "Unknown player",
      score: Number(membership.score ?? 0),
      rack: Array.isArray(membership.rack)
        ? membership.rack.filter(isRackTile)
        : null,
      turnOrder: membership.turn_order,
    })),
    turns: turns.map((turn) => {
      const boardAfter = normalizeBoard((turn.board_after ?? {}) as Board);
      const words = canonicalizeSavedTurnWords(
        turn.words,
        turn.move,
        boardAfter,
      );
      return {
        id: turn.id,
        playerId: turn.player_id,
        playerName: names.get(turn.player_id) ?? "Unknown player",
        turnNumber: turn.turn_number,
        move: turn.move,
        words,
        hook: canonicalizeSavedTurnHook(
          turn.hook,
          turn.move,
          boardAfter,
          words,
        ),
        score: turn.score,
        actionType: turn.action_type,
        boardAfter,
        ...(currentOwnerId ? {
          rackBefore: Array.isArray(turn.rack_before) ? turn.rack_before.filter(isRackTile) : null,
        } : {}),
        passStreakAfter: turn.pass_streak_after,
        createdAt: turn.created_at,
      };
    }),
  };
}

export const handlePublicGame: RequestHandler = async (req, res) => {
  try {
    const game = await loadGame(req.params.gameId);
    if (!game) return res.status(404).json({ error: "Game not found." });
    return res.json(game);
  } catch (error) {
    console.error("Unable to load public game", error);
    return res.status(500).json({ error: "Unable to load game." });
  }
};

export const handlePublicGames: RequestHandler = async (req, res) => {
  try {
    const status = String(req.query.status ?? "");
    let query = getSupabase()
      .from("games")
      .select("id,updated_at")
      .order("updated_at", { ascending: false })
      .limit(5);
    if (["ongoing", "completed"].includes(status))
      query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw error;
    const loaded = await Promise.all(
      (data ?? []).map(async (row) => ({
        row,
        game: await loadGame(String(row.id)),
      })),
    );
    return res.json({
      games: loaded.flatMap(({ row, game }) =>
        game
          ? [
              {
                id: game.id,
                status: game.status,
                isPinned: false,
                opponentName: game.opponentName,
                currentPlayerId: game.currentPlayerId,
                currentPlayerRole:
                  game.players.find(
                    (player) => player.id === game.currentPlayerId,
                  )?.role ?? null,
                userScore:
                  game.players.find((player) => player.role === "user")
                    ?.score ?? 0,
                opponentScore:
                  game.players.find((player) => player.role === "opponent")
                    ?.score ?? 0,
                turnCount: game.turns.length,
                endedReason: game.endedReason as GameEndReason | null,
                endedAt: game.endedAt,
                updatedAt: String(row.updated_at),
              },
            ]
          : [],
      ),
    });
  } catch (error) {
    console.error("Unable to list public games", error);
    return res.status(500).json({ error: "Unable to list games." });
  }
};

router.get("/", async (_req, res) => {
  try {
    const currentOwnerId = ownerId(res);
    const status = String(_req.query.status ?? "");
    let query = getSupabase()
      .from("games")
      .select(
        "id,status,is_pinned,opponent_name,current_player_id,ended_reason,ended_at,updated_at",
      )
      .eq("owner_id", currentOwnerId)
      .order("updated_at", { ascending: false });
    if (["setup", "ongoing", "completed"].includes(status))
      query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw error;
    const rows = data ?? [];
    const gameIds = rows.map((row) => row.id as string);
    const memberships = gameIds.length
      ? await getSupabase()
          .from("game_players")
          .select("game_id,player_id,role,score")
          .in("game_id", gameIds)
      : { data: [], error: null };
    if (memberships.error) throw memberships.error;
    const turns = gameIds.length
      ? await getSupabase()
          .from("turns")
          .select("game_id")
          .in("game_id", gameIds)
      : { data: [], error: null };
    if (turns.error) throw turns.error;
    const currentPlayerRoles = new Map<string, "user" | "opponent">();
    const scores = new Map<string, { user: number; opponent: number }>();
    for (const membership of memberships.data ?? []) {
      const row = rows.find((candidate) => candidate.id === membership.game_id);
      const gameScores = scores.get(membership.game_id as string) ?? {
        user: 0,
        opponent: 0,
      };
      if (membership.role === "user")
        gameScores.user = Number(membership.score ?? 0);
      if (membership.role === "opponent")
        gameScores.opponent = Number(membership.score ?? 0);
      scores.set(membership.game_id as string, gameScores);
      if (row?.current_player_id === membership.player_id)
        currentPlayerRoles.set(
          row.id as string,
          membership.role as "user" | "opponent",
        );
    }
    const turnCounts = new Map<string, number>();
    for (const turn of turns.data ?? [])
      turnCounts.set(
        turn.game_id as string,
        (turnCounts.get(turn.game_id as string) ?? 0) + 1,
      );
    res.json({
      games: rows.map((row) => {
        const gameScores = scores.get(row.id as string) ?? {
          user: 0,
          opponent: 0,
        };
        return {
          id: row.id,
          status: row.status,
          isPinned: Boolean(row.is_pinned),
          opponentName: row.opponent_name,
          currentPlayerId: row.current_player_id,
          currentPlayerRole: currentPlayerRoles.get(row.id as string) ?? null,
          userScore: gameScores.user,
          opponentScore: gameScores.opponent,
          turnCount: turnCounts.get(row.id as string) ?? 0,
          endedReason: (row.ended_reason as GameEndReason | null) ?? null,
          endedAt: row.ended_at ?? null,
          updatedAt: row.updated_at,
        };
      }),
    });
  } catch (error) {
    console.error("Unable to list games", error);
    res.status(500).json({ error: "Unable to list games." });
  }
});

router.post("/", async (req, res) => {
  try {
    const auth = res.locals.auth as RequestAuth;
    const currentOwnerId = ownerId(res);
    const input = normalizedCreateInput(req.body);
    const gameId = randomUUID();
    const userPlayerId = randomUUID();
    const opponentPlayerId = randomUUID();
    const firstPlayerId =
      input.firstPlayer === "user" ? userPlayerId : opponentPlayerId;
    const userRack: RackTile[] = [];
    const remainingBag = createTileBag();

    const { error: playersError } = await getSupabase()
      .from("players")
      .insert([
        { id: userPlayerId, owner_id: currentOwnerId, name: displayName(auth) },
        {
          id: opponentPlayerId,
          owner_id: currentOwnerId,
          name: input.opponentName,
        },
      ]);
    if (playersError) throw playersError;

    const { error: gameError } = await getSupabase().from("games").insert({
      id: gameId,
      owner_id: currentOwnerId,
      status: "ongoing",
      dictionary: input.dictionary,
      opponent_name: input.opponentName,
      first_player_id: firstPlayerId,
      current_player_id: firstPlayerId,
      board: {},
      bag: remainingBag,
      bag_empty_confirmed: false,
      tile_state: newGameTileState(),
    });
    if (gameError) {
      await cleanupCreatedGame(gameId, [userPlayerId, opponentPlayerId]);
      throw gameError;
    }

    const { error: membershipsError } = await getSupabase()
      .from("game_players")
      .insert([
        {
          game_id: gameId,
          player_id: userPlayerId,
          role: "user",
          score: 0,
          rack: userRack,
          turn_order: input.firstPlayer === "user" ? 1 : 2,
        },
        {
          game_id: gameId,
          player_id: opponentPlayerId,
          role: "opponent",
          score: 0,
          rack: null,
          turn_order: input.firstPlayer === "opponent" ? 1 : 2,
        },
      ]);
    if (membershipsError) {
      await cleanupCreatedGame(gameId, [userPlayerId, opponentPlayerId]);
      throw membershipsError;
    }

    res.status(201).json(await loadGame(gameId, currentOwnerId));
  } catch (error) {
    console.error("Unable to create game", error);
    res.status(500).json({ error: "Unable to create game." });
  }
});

router.patch("/:gameId/pin", async (req, res) => {
  try {
    const currentOwnerId = ownerId(res);
    const pinned = (req.body ?? {}).pinned;
    if (typeof pinned !== "boolean")
      return res
        .status(422)
        .json({ error: "A boolean pin value is required." });

    const { data: game, error: gameError } = await getSupabase()
      .from("games")
      .select("id")
      .eq("id", req.params.gameId)
      .eq("owner_id", currentOwnerId)
      .maybeSingle();
    if (gameError) throw gameError;
    if (!game) return res.status(404).json({ error: "Game not found." });

    const { error: updateError } = await getSupabase()
      .from("games")
      .update({ is_pinned: pinned })
      .eq("id", req.params.gameId)
      .eq("owner_id", currentOwnerId);
    if (updateError) throw updateError;

    return res.json({ id: req.params.gameId, isPinned: pinned });
  } catch (error) {
    console.error("Unable to update game pin", error);
    return res.status(500).json({ error: "Unable to update game pin." });
  }
});

router.post("/:gameId/rack", async (req, res) => {
  try {
    const currentOwnerId = ownerId(res);
    const game = await loadGame(req.params.gameId, currentOwnerId);
    if (!game) return res.status(404).json({ error: "Game not found." });
    if (game.status !== "ongoing")
      return res.status(409).json({ error: "This game is already completed." });

    const input = (req.body ?? {}) as {
      playerId?: string;
      tileIds?: string[];
      expectedLastTurnNumber?: number;
    };
    if (!input.playerId || !Array.isArray(input.tileIds))
      return res
        .status(422)
        .json({ error: "A player and tile selection are required." });
    if (game.currentPlayerId !== input.playerId)
      return res.status(409).json({ error: "It is not this player's turn." });
    if (
      input.expectedLastTurnNumber !== undefined &&
      input.expectedLastTurnNumber !== (game.turns[0]?.turnNumber ?? 0)
    )
      return res.status(409).json({ error: "The current turn has changed." });

    const player = game.players.find(
      (candidate) => candidate.id === input.playerId,
    );
    if (!player)
      return res.status(403).json({ error: "Player is not in this game." });
    if (player.role !== "user")
      return res
        .status(422)
        .json({ error: "Only your rack can be selected and saved." });

    const currentRack = player.rack ?? [];
    const tileIds = input.tileIds.map(String);
    const remainingSlots = Math.min(7 - currentRack.length,
      game.tileState ? game.tileState.initialUserSlots + game.tileState.physicalBagCount : 7 - currentRack.length);
    if (!tileIds.length || tileIds.length > remainingSlots)
      return res.status(422).json({
        error: `Choose between one and ${Math.max(1, remainingSlots)} tiles.`,
      });
    if (new Set(tileIds).size !== tileIds.length)
      return res
        .status(422)
        .json({ error: "A tile can only be selected once." });

    const selected = tileIds.map((tileId) =>
      game.bag.find((tile) => tile.id === tileId),
    );
    if (selected.some((tile) => !tile))
      return res.status(422).json({
        error: "Every selected tile must come from the tile bag.",
      });

    const selectedTiles = selected.filter((tile): tile is RackTile =>
      Boolean(tile),
    );
    const selectedIds = new Set(selectedTiles.map((tile) => tile.id));
    await recordActionWithRpc({
      game,
      player,
      owner: currentOwnerId,
      actionType: null,
      move: [],
      words: [],
      hook: null,
      score: 0,
      boardAfter: game.board,
      bagAfter: game.bag.filter((tile) => !selectedIds.has(tile.id)),
      rackAfter: [...currentRack, ...selectedTiles],
      updateRack: true,
      passStreak: game.passStreak,
      nextPlayerId: game.currentPlayerId,
      endedReason: null,
      now: new Date().toISOString(),
      turnNumber: 0,
    });
    return res.json(await loadGame(game.id, currentOwnerId));
  } catch (error) {
    console.error("Unable to select game rack", error);
    if (isActionConflict(error))
      return res.status(409).json({
        error:
          "The game changed before the rack was saved. Reload and try again.",
      });
    return res.status(500).json({ error: "Unable to save the selected rack." });
  }
});

router.patch("/:gameId/bag-state", async (req, res) => {
  try {
    const currentOwnerId = ownerId(res);
    const game = await loadGame(req.params.gameId, currentOwnerId);
    if (!game) return res.status(404).json({ error: "Game not found." });
    if (game.status !== "ongoing")
      return res.status(409).json({ error: "This game is already completed." });

    const input = (req.body ?? {}) as Partial<GameBagStateInput>;
    if (!input.playerId || typeof input.bagEmptyConfirmed !== "boolean")
      return res.status(422).json({
        error: "A player and physical bag state are required.",
      });
    if (game.currentPlayerId !== input.playerId)
      return res.status(409).json({ error: "It is not this player's turn." });
    if (
      input.expectedLastTurnNumber !== undefined &&
      input.expectedLastTurnNumber !== (game.turns[0]?.turnNumber ?? 0)
    )
      return res.status(409).json({ error: "The current turn has changed." });

    if (input.physicalBagCount !== undefined || game.tileState) {
      const user = game.players.find((p) => p.role === "user");
      const initialSlots = game.tileState?.initialUserSlots ??
        (game.turns.length === 0 ? Math.max(0, 7 - (user?.rack?.length ?? 0)) : 0);
      const count = input.physicalBagCount ?? (input.bagEmptyConfirmed ? 0 : null);
      if (count !== null) {
        const reconciled = reconcileTileState(game.bag.length, count, initialSlots);
        if (!reconciled || (input.bagEmptyConfirmed && count !== 0))
          return res.status(422).json({ error: "The physical count does not match the unseen inventory and rack reserves." });
        const player = game.players.find((p) => p.id === input.playerId);
        await recordActionWithRpc({
          game, player, owner: currentOwnerId, actionType: null, move: [], words: [], hook: null,
          score: 0, boardAfter: game.board, bagAfter: game.bag, rackAfter: null, updateRack: false,
          passStreak: game.passStreak, nextPlayerId: game.currentPlayerId, endedReason: null,
          now: new Date().toISOString(), turnNumber: 0, tileStateOverride: reconciled,
        });
        return res.json(await loadGame(game.id, currentOwnerId));
      }
      return res.status(422).json({ error: "Enter the physical bag count to reopen the bag." });
    }

    const { error } = await getSupabase()
      .from("games")
      .update({ bag_empty_confirmed: input.bagEmptyConfirmed })
      .eq("id", game.id)
      .eq("owner_id", currentOwnerId)
      .eq("current_player_id", input.playerId)
      .eq("status", "ongoing");
    if (error) {
      if (isMissingColumnError(error, "games", "bag_empty_confirmed"))
        return res.status(409).json({
          code: "bag_state_migration_required",
          error:
            "Apply the bag-state migration before confirming the physical bag.",
        });
      throw error;
    }
    return res.json(await loadGame(game.id, currentOwnerId));
  } catch (error) {
    console.error("Unable to update physical bag state", error);
    return res
      .status(500)
      .json({ error: "Unable to update physical bag state." });
  }
});

router.get("/:gameId", async (req, res) => {
  try {
    const game = await loadGame(req.params.gameId, ownerId(res));
    return game
      ? res.json(game)
      : res.status(404).json({ error: "Game not found." });
  } catch (error) {
    console.error("Unable to load game", error);
    return res.status(500).json({ error: "Unable to load game." });
  }
});

router.delete("/:gameId", async (req, res) => {
  try {
    const currentOwnerId = ownerId(res);
    const game = await loadGame(req.params.gameId, currentOwnerId);
    // DELETE is idempotent: if a prior request already removed this owner's
    // game, the desired state is already complete, so report success again.
    if (!game) return res.status(204).send();

    const playerIds = game.players.map((player) => player.id);
    const supabase = getSupabase();
    const { error: turnsError } = await supabase
      .from("turns")
      .delete()
      .eq("game_id", game.id);
    if (turnsError) throw turnsError;

    const { error: membershipsError } = await supabase
      .from("game_players")
      .delete()
      .eq("game_id", game.id);
    if (membershipsError) throw membershipsError;

    const { error: gameError } = await supabase
      .from("games")
      .delete()
      .eq("id", game.id)
      .eq("owner_id", currentOwnerId);
    if (gameError) throw gameError;

    if (playerIds.length) {
      const [memberships, turns] = await Promise.all([
        supabase
          .from("game_players")
          .select("player_id")
          .in("player_id", playerIds),
        supabase.from("turns").select("player_id").in("player_id", playerIds),
      ]);
      if (memberships.error) throw memberships.error;
      if (turns.error) throw turns.error;
      const remainingPlayerIds = new Set([
        ...(memberships.data ?? []).map((row) => row.player_id as string),
        ...(turns.data ?? []).map((row) => row.player_id as string),
      ]);
      const unusedPlayerIds = playerIds.filter(
        (playerId) => !remainingPlayerIds.has(playerId),
      );
      if (unusedPlayerIds.length) {
        const { error: playersError } = await supabase
          .from("players")
          .delete()
          .eq("owner_id", currentOwnerId)
          .in("id", unusedPlayerIds);
        if (playersError) throw playersError;
      }
    }

    return res.status(204).send();
  } catch (error) {
    console.error("Unable to delete game", error);
    return res.status(500).json({ error: "Unable to delete game." });
  }
});

router.post("/:gameId/actions", async (req, res) => {
  try {
    const currentOwnerId = ownerId(res);
    const game = await loadGame(req.params.gameId, currentOwnerId);
    if (!game) return res.status(404).json({ error: "Game not found." });
    if (game.status !== "ongoing")
      return res.status(409).json({ error: "This game is already completed." });

    const input = (req.body ?? {}) as Partial<GameActionInput>;
    if (game.needsTileStateReconciliation && input.type !== "resign")
      return res.status(409).json({ error: "Set the physical bag count before recording another turn." });
    if (!input.playerId || !input.type)
      return res
        .status(422)
        .json({ error: "A player and action type are required." });
    if (game.currentPlayerId !== input.playerId)
      return res.status(409).json({ error: "It is not this player's turn." });
    if (
      input.expectedLastTurnNumber !== undefined &&
      input.expectedLastTurnNumber !== (game.turns[0]?.turnNumber ?? 0)
    )
      return res.status(409).json({ error: "The current turn has changed." });
    const player = game.players.find(
      (candidate) => candidate.id === input.playerId,
    );
    if (!player)
      return res.status(403).json({ error: "Player is not in this game." });
    const hasKnownRack = player.role === "user";
    const knownRack = hasKnownRack
      ? Array.isArray(player.rack)
        ? player.rack
        : []
      : null;

    const { data: gameState, error: gameStateError } = await getSupabase()
      .from("games")
      .select("bag")
      .eq("id", game.id)
      .eq("owner_id", currentOwnerId)
      .single();
    if (gameStateError) throw gameStateError;
    const bag = Array.isArray(gameState.bag)
      ? (gameState.bag as RackTile[]).filter(isRackTile)
      : [];
    const physicalCount = drawableBagCount(bag.length, game.bagEmptyConfirmed, game.tileState?.physicalBagCount);
    const drawableBag = physicalCount > 0 ? bag : [];
    const nextPlayer =
      game.players.find(
        (candidate) => candidate.turnOrder !== player.turnOrder,
      ) ?? player;
    const turnNumber = (game.turns[0]?.turnNumber ?? 0) + 1;
    const now = new Date().toISOString();

    if (input.type === "resign") {
      await recordActionWithRpc({
        game,
        player,
        owner: currentOwnerId,
        actionType: null,
        move: [],
        words: [],
        hook: null,
        score: 0,
        boardAfter: game.board,
        bagAfter: bag,
        rackAfter: null,
        updateRack: false,
        passStreak: game.passStreak,
        nextPlayerId: null,
        endedReason: "resigned",
        now,
        turnNumber: 0,
        finalResult: createFinalResult(
          game,
          "resignation",
          undefined,
          player.id,
        ),
      });
      return res.json(await loadGame(game.id, currentOwnerId));
    }

    if (input.type === "pass") {
      const passStreak = nextPassStreak(game.passStreak);
      const endsGame = passWouldEndGame(
        game.passStreak,
        physicalCount,
      );
      if (endsGame && input.confirmEnd !== true) {
        return res.status(409).json({
          code: "pass_deadlock_warning",
          error:
            "This pass will end the game because both players have passed twice in succession.",
        });
      }
      return await persistTurnAction({
        res,
        game,
        player,
        owner: currentOwnerId,
        actionType: "pass",
        move: [],
        words: [],
        hook: null,
        score: 0,
        boardAfter: game.board,
        bagAfter: bag,
        rackAfter: knownRack,
        updateRack: hasKnownRack,
        passStreak,
        nextPlayerId: nextPlayer.id,
        endedReason: endsGame ? "pass_deadlock" : null,
        now,
        turnNumber,
        finalResult: endsGame ? createFinalResult(game, "normal") : null,
      });
    }

    if (input.type === "exchange") {
      const tileIds = Array.isArray(input.tileIds) ? input.tileIds : [];
      const letters = Array.isArray(input.letters)
        ? input.letters.map((letter) => String(letter).toUpperCase())
        : [];
      const selectedCount = hasKnownRack ? tileIds.length : letters.length;
      if (!selectedCount || selectedCount > 7)
        return res
          .status(422)
          .json({ error: "Exchange between one and seven tiles." });
      if (physicalCount < 7)
        return res.status(409).json({
          error: "There must be at least seven tiles in the bag to exchange.",
        });

      const manualRack = hasKnownRack && input.manualRack === true;
      const replacementTileIds = Array.isArray(input.replacementTileIds)
        ? input.replacementTileIds.map(String)
        : [];
      let rackAfter: RackTile[] | null = null;
      let bagAfter = bag;
      let move: unknown = { letters };
      if (knownRack) {
        const selected = tileIds.map((tileId) =>
          knownRack.find((tile) => tile.id === tileId),
        );
        if (
          selected.some((tile) => !tile) ||
          new Set(tileIds).size !== tileIds.length
        )
          return res.status(422).json({
            error:
              "Every exchanged tile must come from the acting player's rack.",
          });
        const returned = selected.filter((tile): tile is RackTile =>
          Boolean(tile),
        );
        if (manualRack) {
          const replacementCount = Math.min(
            returned.length,
            physicalCount,
          );
          if (replacementTileIds.length !== replacementCount)
            return res.status(409).json({
              code: "replenishment_required",
              replacementCount,
              error:
                `Choose ${replacementCount} replacement tile` +
                `${replacementCount === 1 ? "" : "s"} before ending this turn.`,
            });
          if (
            new Set(replacementTileIds).size !== replacementTileIds.length ||
            replacementTileIds.some(
              (tileId) => !drawableBag.some((tile) => tile.id === tileId),
            )
          )
            return res.status(422).json({
              code: "tile_inventory_changed",
              error: "Every replacement tile must come from the tile bag.",
            });
          const replacements = replacementTileIds.map((tileId) =>
            drawableBag.find((tile) => tile.id === tileId),
          ) as RackTile[];
          rackAfter = [
            ...knownRack.filter((tile) => !tileIds.includes(tile.id)),
            ...replacements,
          ];
          bagAfter = shuffleTiles([
            ...bag.filter((tile) => !replacementTileIds.includes(tile.id)),
            ...returned,
          ]);
        } else {
          const exchangedBag = shuffleTiles([...drawableBag, ...returned]);
          const draw = drawTiles(exchangedBag, returned.length);
          rackAfter = [
            ...knownRack.filter((tile) => !tileIds.includes(tile.id)),
            ...draw.drawn,
          ];
          bagAfter = game.bagEmptyConfirmed ? bag : draw.remaining;
        }
        move = {
          tileIds,
          returned: returned.map((tile) => tile.letter),
          ...(manualRack
            ? {
                drawn: replacementTileIds.map(
                  (tileId) =>
                    drawableBag.find((tile) => tile.id === tileId)?.letter,
                ),
              }
            : {
                drawn: (rackAfter ?? [])
                  .slice(-returned.length)
                  .map((tile) => tile.letter),
              }),
        };
      } else if (letters.some((letter) => !/^[A-Z?]$/.test(letter))) {
        return res.status(422).json({
          error: "Observed exchange letters must be A–Z or blank tiles.",
        });
      }

      return await persistTurnAction({
        res,
        game,
        player,
        owner: currentOwnerId,
        actionType: "exchange",
        move,
        words: [],
        hook: null,
        score: 0,
        boardAfter: game.board,
        bagAfter,
        rackAfter,
        updateRack: hasKnownRack,
        passStreak: 0,
        nextPlayerId: nextPlayer.id,
        endedReason: null,
        now,
        turnNumber,
      });
    }

    if (
      input.type !== "play" ||
      !Array.isArray(input.placements) ||
      !input.placements.length
    )
      return res
        .status(422)
        .json({ error: "A play action needs at least one placement." });
    const usedTileIds = new Set<string>();
    const pending: Board = {};
    const normalizedPlacements: GameActionInput["placements"] = [];
    for (const placement of input.placements) {
      if (
        !Number.isInteger(placement.row) ||
        !Number.isInteger(placement.col) ||
        placement.row < 0 ||
        placement.row > 14 ||
        placement.col < 0 ||
        placement.col > 14
      )
        return res
          .status(422)
          .json({ error: "A placement is outside the board." });
      const key = keyFor(placement.row, placement.col);
      if (game.board[key] || pending[key])
        return res
          .status(422)
          .json({ error: "A submitted square is already occupied." });
      const letter = String(placement.letter ?? "").toUpperCase();
      if (!/^[A-Z]$/.test(letter))
        return res
          .status(422)
          .json({ error: "A submitted tile letter is invalid." });
      const rackTile = knownRack?.find((tile) => tile.id === placement.tileId);
      const bagTile =
        !knownRack && placement.tileId
          ? bag.find((tile) => tile.id === placement.tileId)
          : undefined;
      if (knownRack) {
        if (!rackTile || usedTileIds.has(rackTile.id))
          return res.status(422).json({
            error: "A submitted tile is not available in the player's rack.",
          });
        if (!rackTile.wildcard && rackTile.letter !== letter)
          return res
            .status(422)
            .json({ error: "A submitted tile letter is invalid." });
        usedTileIds.add(rackTile.id);
      } else if (placement.tileId) {
        if (!bagTile || usedTileIds.has(bagTile.id))
          return res.status(422).json({
            code: "tile_inventory_changed",
            error: "An observed tile must come from the tile bag.",
          });
        if (!bagTile.wildcard && bagTile.letter !== letter)
          return res
            .status(422)
            .json({ error: "A submitted tile letter is invalid." });
        usedTileIds.add(bagTile.id);
      }
      const wildcard = Boolean(
        rackTile?.wildcard || bagTile?.wildcard || placement.wildcard,
      );
      const tileId =
        rackTile?.id ?? placement.tileId ?? `observed-${randomUUID()}`;
      pending[key] = {
        letter,
        points: wildcard ? 0 : (tilePoints[letter] ?? 0),
        pending: true,
        ...(wildcard ? { wildcard: true } : {}),
      };
      normalizedPlacements.push({
        row: placement.row,
        col: placement.col,
        tileId,
        letter,
        ...(wildcard ? { wildcard: true } : {}),
      });
    }

    const validation = validateMove(game.board, pending);
    if (validation.status !== "valid")
      return res.status(422).json({ error: validation.reason, validation });
    const dictionary = checkWordsInDictionaries(validation.words);
    if (!dictionary.valid && input.allowUnknownWords !== true)
      return res.status(409).json({
        code: "dictionary_warning",
        invalidWords: dictionary.invalidWords,
        dictionaries: dictionary.dictionaries,
        error: `These words were not found in NWL or CSW: ${dictionary.invalidWords.join(", ")}.`,
      });

    if (game.tileState && player.role === "opponent" &&
      (normalizedPlacements.length > game.tileState.opponentRackCount || usedTileIds.size !== normalizedPlacements.length))
      return res.status(422).json({ error: "Observed play exceeds the tracked opponent rack." });
    const boardAfter = normalizeBoard({ ...game.board, ...pending });
    const hook = serializeHookWords(
      game.board,
      boardAfter,
      normalizedPlacements,
      validation.words,
    );
    const manualRack = hasKnownRack && input.manualRack === true;
    const replacementTileIds = Array.isArray(input.replacementTileIds)
      ? input.replacementTileIds.map(String)
      : [];
    let bagAfter = bag;
    let rackAfter: RackTile[] | null = null;
    if (knownRack) {
      if (manualRack) {
        const replacementCount = Math.min(usedTileIds.size, physicalCount);
        if (replacementTileIds.length !== replacementCount)
          return res.status(409).json({
            code: "replenishment_required",
            replacementCount,
            error:
              `Choose ${replacementCount} replacement tile` +
              `${replacementCount === 1 ? "" : "s"} before ending this turn.`,
          });
        if (
          new Set(replacementTileIds).size !== replacementTileIds.length ||
          replacementTileIds.some(
            (tileId) => !drawableBag.some((tile) => tile.id === tileId),
          )
        )
          return res.status(422).json({
            code: "tile_inventory_changed",
            error: "Every replacement tile must come from the tile bag.",
          });
        const replacements = replacementTileIds.map((tileId) =>
          drawableBag.find((tile) => tile.id === tileId),
        ) as RackTile[];
        rackAfter = [
          ...knownRack.filter((tile) => !usedTileIds.has(tile.id)),
          ...replacements,
        ];
        bagAfter = bag.filter((tile) => !replacementTileIds.includes(tile.id));
      } else {
        const draw = drawTiles(drawableBag, Math.min(usedTileIds.size, physicalCount));
        rackAfter = [
          ...knownRack.filter((tile) => !usedTileIds.has(tile.id)),
          ...draw.drawn,
        ];
        bagAfter = game.bagEmptyConfirmed ? bag : draw.remaining;
      }
    } else if (usedTileIds.size) {
      bagAfter = bag.filter((tile) => !usedTileIds.has(tile.id));
    }
    const nextTileState = game.tileState
      ? advanceTileState(game.tileState, player.role, normalizedPlacements.length) : null;
    const endsGame = playEndsWithEmptyRack(
      nextTileState?.physicalBagCount ?? drawableBagCount(bagAfter.length, game.bagEmptyConfirmed),
      rackAfter?.length ?? null,
      player.role === "opponent" && nextTileState
        ? nextTileState.opponentRackCount === 0 : input.observedRackEmpty === true,
    );
    return await persistTurnAction({
      res,
      game,
      player,
      owner: currentOwnerId,
      actionType: "play",
      move: normalizedPlacements,
      words: validation.words,
      hook,
      score: validation.score,
      boardAfter,
      bagAfter,
      rackAfter,
      updateRack: hasKnownRack,
      passStreak: 0,
      nextPlayerId: nextPlayer.id,
      endedReason: endsGame ? "empty_bag_and_rack" : null,
      now,
      turnNumber,
      finalResult: endsGame
        ? createFinalResult(game, "normal", {
            playerId: player.id,
            score: player.score + validation.score,
            rack:
              player.role === "opponent"
                ? []
                : rackAfter,
          })
        : null,
    });
  } catch (error) {
    console.error("Unable to submit game action", error);
    if (isActionConflict(error))
      return res.status(409).json({
        error:
          "The game changed before this action was saved. Reload and try again.",
      });
    return res.status(500).json({ error: "Unable to submit game action." });
  }
});

function isActionConflict(error: unknown): boolean {
  const message = error && typeof error === "object" && "message" in error
    ? String(error.message)
    : String(error);
  return (
    message.includes("game_state_conflict") ||
    message.includes("turn_conflict") ||
    message.includes("duplicate key value")
  );
}

function isMissingHookRpcError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const details = error as Record<string, unknown>;
  const message = [details.code, details.message, details.details]
    .filter((value): value is string => typeof value === "string")
    .join(" ")
    .toLowerCase();
  return (
    (message.includes("record_annotated_game_action") &&
      (message.includes("could not find function") ||
        message.includes("does not exist") ||
        message.includes("schema cache"))) ||
    (message.includes("turns") &&
      message.includes("hook") &&
      message.includes("does not exist"))
  );
}

function isMissingResultRpcError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const details = error as Record<string, unknown>;
  const message = [details.code, details.message, details.details]
    .filter((value): value is string => typeof value === "string")
    .join(" ")
    .toLowerCase();
  return (
    message.includes("record_annotated_game_action") &&
    message.includes("p_final_result")
  );
}

async function persistTurnAction({
  res,
  game,
  player,
  owner,
  actionType,
  move,
  words,
  hook,
  score,
  boardAfter,
  bagAfter,
  rackAfter,
  updateRack,
  passStreak,
  nextPlayerId,
  endedReason,
  now,
  turnNumber,
  finalResult,
}: {
  res: Response;
  game: Awaited<ReturnType<typeof loadGame>> & object;
  player: NonNullable<Awaited<ReturnType<typeof loadGame>>>["players"][number];
  owner: string;
  actionType: "play" | "exchange" | "pass" | null;
  move: unknown;
  words: string[];
  hook: string | null;
  score: number;
  boardAfter: Board;
  bagAfter: RackTile[];
  rackAfter: RackTile[] | null;
  updateRack: boolean;
  passStreak: number;
  nextPlayerId: string | null;
  endedReason: "pass_deadlock" | "empty_bag_and_rack" | null;
  now: string;
  turnNumber: number;
  finalResult?: GameFinalResult | null;
}) {
  await recordActionWithRpc({
    game,
    player,
    owner,
    actionType,
    move,
    words,
    hook,
    score,
    boardAfter,
    bagAfter,
    rackAfter,
    updateRack,
    passStreak,
    nextPlayerId,
    endedReason,
    now,
    turnNumber,
    finalResult,
  });
  return res.json(await loadGame(game.id, owner));
}

async function recordActionWithRpc({
  game,
  player,
  owner,
  actionType,
  move,
  words,
  hook,
  score,
  boardAfter,
  bagAfter,
  rackAfter,
  updateRack,
  passStreak,
  nextPlayerId,
  endedReason,
  now,
  turnNumber,
  finalResult,
  tileStateOverride,
}: {
  game: Awaited<ReturnType<typeof loadGame>> & object;
  player: NonNullable<Awaited<ReturnType<typeof loadGame>>>["players"][number];
  owner: string;
  actionType: "play" | "exchange" | "pass" | null;
  move: unknown;
  words: string[];
  hook: string | null;
  score: number;
  boardAfter: Board;
  bagAfter: RackTile[];
  rackAfter: RackTile[] | null;
  updateRack: boolean;
  passStreak: number;
  nextPlayerId: string | null;
  endedReason: "resigned" | "pass_deadlock" | "empty_bag_and_rack" | null;
  now: string;
  turnNumber: number;
  finalResult?: GameFinalResult | null;
  tileStateOverride?: GameTileState;
}) {
  const completed = Boolean(endedReason);
  const rpcArgs = {
    p_game_id: game.id,
    p_owner_id: owner,
    p_player_id: player.id,
    p_status: completed ? "completed" : "ongoing",
    p_board: boardAfter,
    p_bag: bagAfter,
    p_current_player_id: completed ? null : nextPlayerId,
    p_pass_streak: passStreak,
    p_ended_reason: endedReason,
    p_ended_by: completed ? player.id : null,
    p_ended_at: completed ? now : null,
    p_action_type: actionType,
    p_move: move,
    p_words: words,
    p_hook: hook,
    p_score: score,
    p_rack_before: player.rack,
    p_rack_after: rackAfter,
    p_update_rack: updateRack,
    p_board_after: boardAfter,
    p_pass_streak_after: passStreak,
    p_turn_number: turnNumber,
    p_final_result: finalResult ?? null,
  };
  const supabase = getSupabase();
  if (game.tileState || tileStateOverride) {
    const nextState = tileStateOverride ?? (actionType === "play"
      ? advanceTileState(game.tileState, player.role, Array.isArray(move) ? move.length : 0)
      : actionType === null && updateRack && rackAfter
        ? enterInitialUserTiles(game.tileState, rackAfter.length - (player.rack?.length ?? 0))
        : game.tileState);
    if (!validTileState(nextState, bagAfter.length))
      throw new Error("The tile state no longer matches the unseen inventory.");
    const result = await supabase.rpc("record_annotated_game_action", {
      ...rpcArgs, p_tile_state: nextState, p_expected_tile_state: game.tileState ?? null,
    });
    if (result.error) throw result.error;
    return;
  }
  const result = await supabase.rpc("record_annotated_game_action", rpcArgs);
  if (!result.error) return;
  if (isMissingResultRpcError(result.error)) {
    if (finalResult)
      throw new Error(
        "The game-result migration is required before completing this game.",
      );
    const { p_final_result: _result, ...legacyRpcArgs } = rpcArgs;
    const legacyResult = await supabase.rpc(
      "record_annotated_game_action",
      legacyRpcArgs,
    );
    if (!legacyResult.error) return;
    if (!isMissingHookRpcError(legacyResult.error) || finalResult)
      throw legacyResult.error;
    const { p_hook: _hook, ...oldRpcArgs } = legacyRpcArgs;
    const compatibilityResult = await supabase.rpc(
      "record_annotated_game_action",
      oldRpcArgs,
    );
    if (compatibilityResult.error) throw compatibilityResult.error;
    return;
  }
  if (!isMissingHookRpcError(result.error)) throw result.error;

  // The hook column/RPC is an additive migration. Keep actions working while
  // an older deployment is being upgraded; the hook is simply unavailable in
  // that compatibility path.
  const { p_hook: _hook, ...legacyRpcArgs } = rpcArgs;
  const legacyResult = await supabase.rpc(
    "record_annotated_game_action",
    legacyRpcArgs,
  );
  if (!legacyResult.error) return;
  if (!isMissingResultRpcError(legacyResult.error) || finalResult)
    throw legacyResult.error;
  const { p_final_result: _result, ...legacyWithoutResult } = legacyRpcArgs;
  const compatibilityResult = await supabase.rpc(
    "record_annotated_game_action",
    legacyWithoutResult,
  );
  if (compatibilityResult.error) throw compatibilityResult.error;
}

router.post("/:gameId/moves", async (req, res) => {
  try {
    const currentOwnerId = ownerId(res);
    const game = await loadGame(req.params.gameId, currentOwnerId);
    if (!game) return res.status(404).json({ error: "Game not found." });
    if (game.status !== "ongoing")
      return res.status(409).json({ error: "This game is not active." });

    if (game.tileState)
      return res.status(409).json({ error: "Use the turn actions endpoint for tracked games." });

    const { playerId, placements } = req.body as {
      playerId?: string;
      placements?: Array<{
        row: number;
        col: number;
        tileId: string;
        letter: string;
      }>;
    };
    if (!playerId || !Array.isArray(placements) || !placements.length)
      return res
        .status(422)
        .json({ error: "A player and at least one placement are required." });
    if (game.currentPlayerId !== playerId)
      return res.status(409).json({ error: "It is not this player's turn." });
    const player = game.players.find((candidate) => candidate.id === playerId);
    if (!player)
      return res.status(403).json({ error: "Player is not in this game." });
    if (!player.rack)
      return res.status(409).json({
        error:
          "This move endpoint requires a known rack; opponent annotation will be added in the turn-action phase.",
      });

    const usedTileIds = new Set<string>();
    const pending: Board = {};
    for (const placement of placements) {
      if (
        !Number.isInteger(placement.row) ||
        !Number.isInteger(placement.col) ||
        placement.row < 0 ||
        placement.row > 14 ||
        placement.col < 0 ||
        placement.col > 14
      )
        return res
          .status(422)
          .json({ error: "A placement is outside the board." });
      const key = keyFor(placement.row, placement.col);
      const rackTile = player.rack.find((tile) => tile.id === placement.tileId);
      if (!rackTile || usedTileIds.has(rackTile.id))
        return res.status(422).json({
          error: "A submitted tile is not available in the player's rack.",
        });
      if (game.board[key] || pending[key])
        return res
          .status(422)
          .json({ error: "A submitted square is already occupied." });
      const letter = String(placement.letter ?? "").toUpperCase();
      if (
        !/^[A-Z]$/.test(letter) ||
        (!rackTile.wildcard && letter !== rackTile.letter)
      )
        return res
          .status(422)
          .json({ error: "A submitted tile letter is invalid." });
      usedTileIds.add(rackTile.id);
      pending[key] = {
        letter,
        points: rackTile.wildcard ? 0 : rackTile.points,
        pending: true,
        ...(rackTile.wildcard ? { wildcard: true } : {}),
      } as BoardTile;
    }

    const validation = validateMove(game.board, pending);
    if (validation.status !== "valid")
      return res.status(422).json({ error: validation.reason, validation });
    const dictionary = checkWordsInDictionaries(validation.words);
    if (!dictionary.valid)
      return res.status(422).json({
        error: `Some words are not valid: ${dictionary.invalidWords.join(", ")}.`,
      });

    const { data: gameState, error: gameStateError } = await getSupabase()
      .from("games")
      .select("bag")
      .eq("id", game.id)
      .eq("owner_id", currentOwnerId)
      .single();
    if (gameStateError) throw gameStateError;
    const bag = Array.isArray(gameState.bag)
      ? (gameState.bag as RackTile[]).filter(isRackTile)
      : [];
    const drawn = bag.slice(0, usedTileIds.size);
    const rackAfter = [
      ...player.rack.filter((tile) => !usedTileIds.has(tile.id)),
      ...drawn,
    ];
    const boardAfter = normalizeBoard({ ...game.board, ...pending });
    const hook = serializeHookWords(
      game.board,
      boardAfter,
      placements,
      validation.words,
    );
    const nextPlayer =
      game.players.find(
        (candidate) => candidate.turnOrder !== player.turnOrder,
      ) ?? player;
    const turnNumber = (game.turns[0]?.turnNumber ?? 0) + 1;

    const { error: gameUpdateError } = await getSupabase()
      .from("games")
      .update({
        board: boardAfter,
        bag: bag.slice(drawn.length),
        current_player_id: nextPlayer.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", game.id)
      .eq("owner_id", currentOwnerId);
    if (gameUpdateError) throw gameUpdateError;
    const { error: playerUpdateError } = await getSupabase()
      .from("game_players")
      .update({ rack: rackAfter, score: player.score + validation.score })
      .eq("game_id", game.id)
      .eq("player_id", player.id);
    if (playerUpdateError) throw playerUpdateError;
    const { error: turnError } = await getSupabase().from("turns").insert({
      game_id: game.id,
      player_id: player.id,
      turn_number: turnNumber,
      move: placements,
      words: validation.words,
      hook,
      score: validation.score,
      rack_before: player.rack,
      rack_after: rackAfter,
      board_after: boardAfter,
    });
    if (turnError) throw turnError;
    return res.json(await loadGame(game.id, currentOwnerId));
  } catch (error) {
    console.error("Unable to submit move", error);
    return res.status(500).json({ error: "Unable to submit move." });
  }
});

export default router;
