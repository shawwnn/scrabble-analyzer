import type {
  CreateGameInput,
  GameActionInput,
  GameBagStateInput,
  UserGameSummary,
} from "@shared/game";
import {
  drawableBagCount,
  nextPassStreak,
  passWouldEndGame,
  playEndsWithEmptyRack,
} from "@shared/game-action-rules";
import { advanceTileState, enterInitialUserTiles, newGameTileState, reconcileTileState, validTileState } from "@shared/game-tile-state";
import { settleGameEnd } from "@shared/game-settlement";
import { standardTileDistribution, tilePoints } from "@shared/tiles";
import type { PersistedGame } from "./game-api";
import { validateMove, type BoardTile } from "./game-data";
import {
  GUEST_GAMES_KEY,
  loadGuestPracticeSession,
  startGuestPracticeSession,
} from "./guest-practice-store";

const browserStorage = () =>
  typeof window === "undefined" ? null : window.localStorage;
const randomId = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const shuffleTiles = <T>(tiles: T[]) =>
  [...tiles].sort(() => Math.random() - 0.5);
const readGames = () => {
  const storage = browserStorage();
  const raw = storage?.getItem(GUEST_GAMES_KEY);
  try {
    return raw ? (JSON.parse(raw) as PersistedGame[]) : [];
  } catch {
    storage?.removeItem(GUEST_GAMES_KEY);
    return [];
  }
};
const saveGuestPracticeGame = (id: string, game: PersistedGame) => {
  const games = readGames().map((candidate) =>
    candidate.id === id ? game : candidate,
  );
  browserStorage()?.setItem(GUEST_GAMES_KEY, JSON.stringify(games));
};
function createBag() {
  return Object.entries(standardTileDistribution)
    .flatMap(([letter, count]) =>
      Array.from({ length: count }, () => ({
        id: `tile-${randomId()}`,
        letter,
        points: tilePoints[letter] ?? 0,
        ...(letter === "?" ? { wildcard: true } : {}),
      })),
    )
    .sort(() => Math.random() - 0.5);
}
const createPlayer = (id, role, name, turnOrder) => ({
  id,
  role,
  name,
  score: 0,
  rack: role === "user" ? [] : null,
  turnOrder,
});
function finalResultFor(
  game: PersistedGame,
  kind: "normal" | "resignation",
  override?: {
    playerId: string;
    score: number;
    rack: PersistedGame["players"][number]["rack"];
  },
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
function applyFinalScores(
  players: PersistedGame["players"],
  finalResult: NonNullable<PersistedGame["finalResult"]>,
) {
  return players.map((player) =>
    player.id === finalResult.userPlayerId
      ? { ...player, score: finalResult.userScore }
      : player.id === finalResult.opponentPlayerId
        ? { ...player, score: finalResult.opponentScore }
        : player,
  );
}
export function createGuestPracticeGame(input: CreateGameInput): PersistedGame {
  loadGuestPracticeSession() ?? startGuestPracticeSession();
  const userId = randomId();
  const opponentId = randomId();
  const first = input.firstPlayer === "opponent" ? opponentId : userId;
  const opponentName = input.opponentName?.trim() || "Opponent";
  const bag = createBag();
  const game = {
    id: `practice_${randomId()}`,
    status: "ongoing" as const,
    dictionary: input.dictionary ?? "CSW",
    opponentName,
    currentPlayerId: first,
    bagEmptyConfirmed: false,
    tileState: newGameTileState(),
    passStreak: 0,
    endedReason: null,
    endedBy: null,
    endedAt: null,
    finalResult: null,
    board: {},
    bag,
    bagCount: bag.length,
    players: [
      createPlayer(
        userId,
        "user",
        "You",
        input.firstPlayer === "opponent" ? 2 : 1,
      ),
      createPlayer(
        opponentId,
        "opponent",
        opponentName,
        input.firstPlayer === "opponent" ? 1 : 2,
      ),
    ],
    turns: [],
  } satisfies PersistedGame;
  browserStorage()?.setItem(
    GUEST_GAMES_KEY,
    JSON.stringify([...readGames(), game]),
  );
  return game;
}
export function loadGuestPracticeGame(id: string) {
  if (!loadGuestPracticeSession()) return null;
  const game = readGames().find((candidate) => candidate.id === id);
  return game ? { ...game, finalResult: game.finalResult ?? null,
    ...( !game.tileState && !game.bagEmptyConfirmed && game.turns.length > 0
      ? { needsTileStateReconciliation: true } : {}) } : null;
}

export function listGuestPracticeGames(
  status: "ongoing" | "completed",
): UserGameSummary[] {
  if (!loadGuestPracticeSession()) return [];
  return readGames()
    .filter((game) => game.status === status)
    .map((game) => {
      const user = game.players.find((player) => player.role === "user");
      const opponent = game.players.find(
        (player) => player.role === "opponent",
      );
      const current = game.players.find(
        (player) => player.id === game.currentPlayerId,
      );
      return {
        id: game.id,
        status: game.status,
        isPinned: false,
        opponentName: game.opponentName,
        currentPlayerId: game.currentPlayerId,
        currentPlayerRole: current?.role ?? null,
        userScore: user?.score ?? 0,
        opponentScore: opponent?.score ?? 0,
        turnCount: game.turns.length,
        endedReason: null,
        endedAt: game.endedAt,
        updatedAt:
          game.turns[game.turns.length - 1]?.createdAt ??
          new Date().toISOString(),
      };
    });
}

export function deleteGuestPracticeGame(id: string) {
  if (!loadGuestPracticeSession()) return;
  browserStorage()?.setItem(
    GUEST_GAMES_KEY,
    JSON.stringify(readGames().filter((game) => game.id !== id)),
  );
}

export function setGuestPracticeGameRack(
  id: string,
  playerId: string,
  tileIds: string[],
): PersistedGame {
  const game = loadGuestPracticeGame(id);
  const player = game?.players.find((candidate) => candidate.id === playerId);
  if (!game || !player) throw new Error("Practice game not found or expired.");
  if (game.currentPlayerId !== playerId || player.role !== "user")
    throw new Error("It is not this player's turn.");
  if (game.tileState && tileIds.length > game.tileState.initialUserSlots + game.tileState.physicalBagCount)
    throw new Error("No more tiles are available for your rack.");
  const selected = tileIds.map((tileId) =>
    game.bag.find((tile) => tile.id === tileId),
  );
  if (selected.some((tile) => !tile))
    throw new Error("Every selected tile must come from the tile bag.");
  const tiles = selected.filter((tile): tile is NonNullable<typeof tile> =>
    Boolean(tile),
  );
  const selectedIds = new Set(tileIds);
  const nextGame = {
    ...game,
    bag: game.bag.filter((tile) => !selectedIds.has(tile.id)),
    bagCount: game.bag.length - tiles.length,
    tileState: game.tileState ? enterInitialUserTiles(game.tileState, tiles.length) : null,
    players: game.players.map((candidate) =>
      candidate.id === playerId
        ? { ...candidate, rack: [...(candidate.rack ?? []), ...tiles] }
        : candidate,
    ),
  };
  browserStorage()?.setItem(
    GUEST_GAMES_KEY,
    JSON.stringify(
      readGames().map((candidate) =>
        candidate.id === id ? nextGame : candidate,
      ),
    ),
  );
  return nextGame;
}

export function setGuestPracticeGameBagState(
  id: string,
  input: GameBagStateInput,
): PersistedGame {
  const game = loadGuestPracticeGame(id);
  if (!game) throw new Error("Practice game not found or expired.");
  if (game.status !== "ongoing")
    throw new Error("This game is already completed.");
  if (game.currentPlayerId !== input.playerId)
    throw new Error("It is not this player's turn.");
  if (
    input.expectedLastTurnNumber !== undefined &&
    input.expectedLastTurnNumber !== (game.turns[0]?.turnNumber ?? 0)
  )
    throw new Error("The current turn has changed.");

  const initialSlots = game.tileState?.initialUserSlots ??
    (game.turns.length === 0 ? Math.max(0, 7 - (game.players.find(p => p.role === "user")?.rack?.length ?? 0)) : 0);
  const count = input.physicalBagCount ?? (game.tileState && input.bagEmptyConfirmed ? 0 : null);
  const tileState = count === null ? null : reconcileTileState(game.bag.length, count, initialSlots);
  if ((count !== null && !tileState) || (game.tileState && count === null))
    throw new Error("The physical count does not match the unseen inventory and rack reserves.");
  const nextGame = {
    ...game,
    tileState: tileState ?? game.tileState,
    needsTileStateReconciliation: false,
    bagEmptyConfirmed: tileState ? tileState.physicalBagCount === 0 : input.bagEmptyConfirmed,
  };
  saveGuestPracticeGame(id, nextGame);
  return nextGame;
}

export function submitGuestPracticeAction(
  id: string,
  input: GameActionInput,
): PersistedGame {
  const game = loadGuestPracticeGame(id);
  const player = game?.players.find(
    (candidate) => candidate.id === input.playerId,
  );
  if (!game || !player) throw new Error("Practice game not found or expired.");
  if (game.currentPlayerId !== player.id) throw new Error("It is not this player's turn.");
  if (game.needsTileStateReconciliation && input.type !== "resign")
    throw new Error("Set the physical bag count before recording another turn.");
  if (input.type === "pass") {
    const passStreak = nextPassStreak(game.passStreak);
    const ended = passWouldEndGame(
      game.passStreak,
      drawableBagCount(game.bag.length, game.bagEmptyConfirmed, game.tileState?.physicalBagCount),
    );
    if (ended && !input.confirmEnd) {
      const error = Object.assign(
        new Error("Both players have passed twice in succession."),
        { code: "pass_deadlock_warning" },
      );
      throw error;
    }
    const finalResult = ended ? finalResultFor(game, "normal") : null;
    const nextGame = {
      ...game,
      status: ended ? ("completed" as const) : game.status,
      currentPlayerId: ended
        ? null
        : (game.players.find((candidate) => candidate.id !== player.id)?.id ??
          null),
      passStreak,
      endedReason: ended ? "pass_deadlock" : null,
      endedBy: ended ? player.id : null,
      endedAt: ended ? new Date().toISOString() : null,
      finalResult,
      players: finalResult
        ? applyFinalScores(game.players, finalResult)
        : game.players,
      turns: [
        {
          id: `turn-${randomId()}`,
          playerId: player.id,
          playerName: player.name,
          turnNumber: (game.turns[0]?.turnNumber ?? 0) + 1,
          move: [],
          words: [],
          score: 0,
          hook: null,
          actionType: "pass" as const,
          rackBefore: player.rack,
          boardAfter: game.board,
          passStreakAfter: passStreak,
          createdAt: new Date().toISOString(),
        },
        ...game.turns,
      ],
    };
    saveGuestPracticeGame(id, nextGame);
    return nextGame;
  }
  if (input.type === "resign") {
    const finalResult = finalResultFor(
      game,
      "resignation",
      undefined,
      player.id,
    );
    const nextGame = {
      ...game,
      status: "completed" as const,
      currentPlayerId: null,
      endedReason: "resigned",
      endedBy: player.id,
      endedAt: new Date().toISOString(),
      finalResult,
      players: finalResult
        ? applyFinalScores(game.players, finalResult)
        : game.players,
    };
    saveGuestPracticeGame(id, nextGame);
    return nextGame;
  }
  if (input.type === "exchange") {
    if (player.role !== "user" || !player.rack)
      throw new Error("Practice exchange currently requires your known rack.");
    const tileIds = input.tileIds ?? [];
    const selected = player.rack.filter((tile) => tileIds.includes(tile.id));
    if (!selected.length || selected.length !== tileIds.length)
      throw new Error(
        "Every exchanged tile must come from the acting player's rack.",
      );
    if (drawableBagCount(game.bag.length, game.bagEmptyConfirmed, game.tileState?.physicalBagCount) < 7)
      throw new Error(
        "There must be at least seven tiles in the bag to exchange.",
      );
    const pool = shuffleTiles([...game.bag, ...selected]);
    const replacements = pool.slice(0, selected.length);
    const nextGame = {
      ...game,
      bag: pool.slice(selected.length),
      bagCount: game.bag.length,
      currentPlayerId:
        game.players.find((candidate) => candidate.id !== player.id)?.id ??
        null,
      passStreak: 0,
      players: game.players.map((candidate) =>
        candidate.id === player.id
          ? {
              ...candidate,
              rack: [
                ...player.rack.filter((tile) => !tileIds.includes(tile.id)),
                ...replacements,
              ],
            }
          : candidate,
      ),
      turns: [
        {
          id: `turn-${randomId()}`,
          playerId: player.id,
          playerName: player.name,
          turnNumber: (game.turns[0]?.turnNumber ?? 0) + 1,
          move: {
            tileIds,
            returned: selected.map((tile) => tile.letter),
            drawn: replacements.map((tile) => tile.letter),
          },
          words: [],
          score: 0,
          hook: null,
          actionType: "exchange" as const,
          rackBefore: player.rack,
          boardAfter: game.board,
          passStreakAfter: 0,
          createdAt: new Date().toISOString(),
        },
        ...game.turns,
      ],
    };
    saveGuestPracticeGame(id, nextGame);
    return nextGame;
  }
  if (input.type !== "play") throw new Error("Unsupported practice action.");
  if (player.role === "user" && !player.rack)
    throw new Error("Practice play currently requires your known rack.");
  if (player.role === "user" && game.tileState?.initialUserSlots)
    throw new Error("Enter your starting rack before playing.");
  const placements = input.placements ?? [];
  const pending = Object.fromEntries(
    placements.map(({ row, col, letter, wildcard }) => [
      `${row},${col}`,
      {
        letter,
        points: wildcard ? 0 : (tilePoints[letter] ?? 0),
      },
    ]),
  ) as Record<string, BoardTile>;
  const validation = validateMove(game.board, pending);
  if (validation.status !== "valid") throw new Error(validation.reason);
  const used = new Set(placements.map((placement) => placement.tileId));
  const physicalCount = drawableBagCount(game.bag.length, game.bagEmptyConfirmed, game.tileState?.physicalBagCount);
  if (game.tileState && player.role === "opponent" && used.size > game.tileState.opponentRackCount)
    throw new Error("Observed play exceeds the tracked opponent rack.");
  const drawableBag = physicalCount ? game.bag : [];
  const drawIds =
    player.role === "user" &&
    !game.bagEmptyConfirmed &&
    input.replacementTileIds?.length
      ? input.replacementTileIds
      : player.role === "user"
        ? drawableBag.slice(0, Math.min(used.size, physicalCount)).map((tile) => tile.id)
        : [];
  if (player.role === "user" && (drawIds.length !== Math.min(used.size, physicalCount) ||
    new Set(drawIds).size !== drawIds.length || drawIds.some(id => !drawableBag.some(t => t.id === id))))
    throw new Error("Choose the correct number of replacement tiles.");
  const consumedIds = player.role === "user" ? drawIds : [...used];
  const replacements = drawableBag.filter((tile) => drawIds.includes(tile.id));
  const boardAfter = { ...game.board, ...pending };
  const bagAfter = game.bag.filter((tile) => !consumedIds.includes(tile.id));
  const rackAfter =
    player.role === "user"
      ? [
          ...(player.rack ?? []).filter((tile) => !used.has(tile.id)),
          ...replacements,
        ]
      : null;
  const tileState = game.tileState ? advanceTileState(game.tileState, player.role, placements.length) : null;
  if (tileState && !validTileState(tileState, bagAfter.length))
    throw new Error("The tile state no longer matches the unseen inventory.");
  const ended = playEndsWithEmptyRack(
    tileState?.physicalBagCount ?? drawableBagCount(bagAfter.length, game.bagEmptyConfirmed),
    player.role === "user" ? rackAfter.length : null,
    player.role === "opponent" && tileState
      ? tileState.opponentRackCount === 0 : input.observedRackEmpty === true,
  );
  const finalResult = ended
    ? finalResultFor(game, "normal", {
        playerId: player.id,
        score: player.score + validation.score,
        rack:
          player.role === "opponent"
            ? []
            : rackAfter,
      })
    : null;
  const nextGame = {
    ...game,
    board: boardAfter,
    bag: bagAfter,
    bagCount: bagAfter.length,
    tileState,
    bagEmptyConfirmed: tileState ? tileState.physicalBagCount === 0 : game.bagEmptyConfirmed,
    status: ended ? ("completed" as const) : game.status,
    currentPlayerId: ended
      ? null
      : (game.players.find((candidate) => candidate.id !== player.id)?.id ??
        null),
    passStreak: 0,
    endedReason: ended ? "empty_bag_and_rack" : null,
    endedBy: ended ? player.id : null,
    endedAt: ended ? new Date().toISOString() : null,
    finalResult,
    players: game.players.map((candidate) =>
      candidate.id === player.id
        ? {
            ...candidate,
            score: candidate.score + validation.score,
            ...(player.role === "user" ? { rack: rackAfter } : {}),
          }
        : candidate,
    ),
    turns: [
      {
        id: `turn-${randomId()}`,
        playerId: player.id,
        playerName: player.name,
        turnNumber: (game.turns[0]?.turnNumber ?? 0) + 1,
        move: placements,
        words: validation.words,
        score: validation.score,
        hook: null,
        actionType: "play" as const,
        rackBefore: player.rack,
        boardAfter,
        passStreakAfter: 0,
        createdAt: new Date().toISOString(),
      },
      ...game.turns,
    ],
  };
  if (finalResult)
    nextGame.players = applyFinalScores(nextGame.players, finalResult);
  saveGuestPracticeGame(id, nextGame);
  return nextGame;
}
