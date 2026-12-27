import { authenticatedRequest } from "@/lib/authenticated-fetch";
import { supabase } from "@/lib/supabase";
import {
  createGuestPracticeGame,
  deleteGuestPracticeGame,
  listGuestPracticeGames,
  loadGuestPracticeGame,
  setGuestPracticeGameBagState,
  setGuestPracticeGameRack,
  submitGuestPracticeAction,
} from "./guest-practice-games";
import type { BoardTile } from "@/lib/game-data";
import type {
  CreateGameInput,
  GameActionInput,
  GameBagStateInput,
  GameFinalResult,
  GameParticipantRole,
  GameStatus,
  UserGameSummary,
} from "@shared/game";

export type GameMode = "owner" | "practice" | "public";
export type GameCapabilities = {
  canEdit: boolean;
  canDelete: boolean;
  canPersist: boolean;
};

export function getGameCapabilities(mode: GameMode): GameCapabilities {
  return {
    canEdit: mode !== "public",
    canDelete: mode !== "public",
    canPersist: mode === "owner",
  };
}

export const isPracticeGameId = (gameId: string) =>
  gameId.startsWith("practice_");

export type PersistedGame = {
  tileState?: import("@shared/game-tile-state").GameTileState | null;
  needsTileStateReconciliation?: boolean;
  id: string;
  status: GameStatus;
  dictionary: string;
  opponentName: string;
  currentPlayerId: string | null;
  bagEmptyConfirmed?: boolean;
  passStreak: number;
  endedReason: string | null;
  endedBy: string | null;
  endedAt: string | null;
  finalResult: GameFinalResult | null;
  board: Record<string, BoardTile>;
  bag: Array<{
    id: string;
    letter: string;
    points: number;
    wildcard?: boolean;
  }>;
  bagCount: number;
  players: Array<{
    id: string;
    role: GameParticipantRole;
    name: string;
    score: number;
    rack: Array<{
      id: string;
      letter: string;
      points: number;
      wildcard?: boolean;
    }> | null;
    turnOrder: number;
  }>;
  turns: Array<{
    id: string;
    playerId: string;
    playerName: string;
    turnNumber: number;
    move: unknown;
    words: string[];
    score: number;
    hook: string | null;
    actionType: "play" | "exchange" | "pass";
    boardAfter: Record<string, BoardTile>;
    rackBefore?: Array<{ id: string; letter: string; points: number; wildcard?: boolean }> | null;
    passStreakAfter: number;
    createdAt: string;
  }>;
};

async function readApiError(response: Response) {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error ?? `Request failed with status ${response.status}.`;
  } catch {
    return `Request failed with status ${response.status}.`;
  }
}

export async function createPersistedGame(
  input: CreateGameInput,
): Promise<PersistedGame> {
  const session = (await supabase?.auth.getSession())?.data.session;
  if (!session) return createGuestPracticeGame(input);
  const response = await authenticatedRequest("/api/games", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await readApiError(response));
  return response.json() as Promise<PersistedGame>;
}

export async function loadPersistedGame(
  gameId: string,
): Promise<PersistedGame> {
  if (isPracticeGameId(gameId)) {
    const game = loadGuestPracticeGame(gameId);
    if (!game) throw new Error("Practice game not found or expired.");
    return game;
  }
  const session = (await supabase?.auth.getSession())?.data.session;
  const path = session
    ? `/api/games/${encodeURIComponent(gameId)}`
    : `/api/public-games/${encodeURIComponent(gameId)}`;
  const response = session
    ? await authenticatedRequest(path)
    : await fetch(path);
  if (!response.ok) throw new Error(await readApiError(response));
  return response.json() as Promise<PersistedGame>;
}

export async function submitGameAction(
  gameId: string,
  input: GameActionInput,
): Promise<PersistedGame> {
  if (isPracticeGameId(gameId)) return submitGuestPracticeAction(gameId, input);
  const response = await authenticatedRequest(
    `/api/games/${encodeURIComponent(gameId)}/actions`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) {
    const errorBody = response.clone();
    const error = new Error(await readApiError(response)) as Error & {
      code?: string;
      invalidWords?: string[];
      replacementCount?: number;
      status: number;
    };
    error.status = response.status;
    try {
      const body = (await errorBody.json()) as {
        code?: string;
        invalidWords?: string[];
        replacementCount?: number;
      };
      error.code = body.code;
      error.invalidWords = body.invalidWords;
      error.replacementCount = body.replacementCount;
    } catch {
      // The response already has a useful message.
    }
    throw error;
  }
  return response.json() as Promise<PersistedGame>;
}

export async function setPersistedGameRack(
  gameId: string,
  playerId: string,
  tileIds: string[],
  expectedLastTurnNumber?: number,
): Promise<PersistedGame> {
  if (isPracticeGameId(gameId))
    return setGuestPracticeGameRack(gameId, playerId, tileIds);
  const response = await authenticatedRequest(
    `/api/games/${encodeURIComponent(gameId)}/rack`,
    {
      method: "POST",
      body: JSON.stringify({ playerId, tileIds, expectedLastTurnNumber }),
    },
  );
  if (!response.ok) {
    throw Object.assign(new Error(await readApiError(response)), {
      status: response.status,
    });
  }
  return response.json() as Promise<PersistedGame>;
}

export async function setPersistedGameBagState(
  gameId: string,
  input: GameBagStateInput,
): Promise<PersistedGame> {
  if (isPracticeGameId(gameId))
    return setGuestPracticeGameBagState(gameId, input);
  const response = await authenticatedRequest(
    `/api/games/${encodeURIComponent(gameId)}/bag-state`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) throw new Error(await readApiError(response));
  return response.json() as Promise<PersistedGame>;
}

export async function deletePersistedGame(gameId: string): Promise<void> {
  if (isPracticeGameId(gameId)) return deleteGuestPracticeGame(gameId);
  const response = await authenticatedRequest(
    `/api/games/${encodeURIComponent(gameId)}`,
    { method: "DELETE" },
  );
  if (!response.ok) throw new Error(await readApiError(response));
}

export async function setPersistedGamePin(
  gameId: string,
  isPinned: boolean,
): Promise<boolean> {
  const response = await authenticatedRequest(
    `/api/games/${encodeURIComponent(gameId)}/pin`,
    {
      method: "PATCH",
      body: JSON.stringify({ pinned: isPinned }),
    },
  );
  if (!response.ok) throw new Error(await readApiError(response));
  const body = (await response.json()) as { isPinned?: boolean };
  return typeof body.isPinned === "boolean" ? body.isPinned : isPinned;
}

export async function listPersistedGames(
  status: "ongoing" | "completed",
): Promise<UserGameSummary[]> {
  const session = (await supabase?.auth.getSession())?.data.session;
  if (!session) {
    const practiceGames = listGuestPracticeGames(status);
    try {
      const response = await fetch(`/api/public-games?status=${status}`);
      if (!response.ok) return practiceGames;
      const body = (await response.json()) as { games?: UserGameSummary[] };
      return [...practiceGames, ...(body.games ?? [])];
    } catch {
      return practiceGames;
    }
  }
  const response = await authenticatedRequest(`/api/games?status=${status}`);
  if (!response.ok) throw new Error(await readApiError(response));
  const body = (await response.json()) as { games?: UserGameSummary[] };
  return body.games ?? [];
}
