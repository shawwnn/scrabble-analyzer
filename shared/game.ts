import type { GameTileState } from "./game-tile-state";

export type GameParticipantRole = "user" | "opponent";

export type GameTurnAction = "play" | "exchange" | "pass";

export type GameActionType = GameTurnAction | "resign";

export type GamePlacementInput = {
  row: number;
  col: number;
  tileId?: string;
  letter: string;
  wildcard?: boolean;
};

export type GameActionInput = {
  type: GameActionType;
  playerId: string;
  expectedLastTurnNumber?: number;
  placements?: GamePlacementInput[];
  tileIds?: string[];
  letters?: string[];
  observedRackEmpty?: boolean;
  confirmEnd?: boolean;
  allowUnknownWords?: boolean;
  manualRack?: boolean;
  replacementTileIds?: string[];
};

export type GameBagStateInput = {
  playerId: string;
  bagEmptyConfirmed: boolean;
  physicalBagCount?: number;
  expectedLastTurnNumber?: number;
};

export type GameStatus = "setup" | "ongoing" | "completed";

export type GameEndReason = "resigned" | "pass_deadlock" | "empty_bag_and_rack";

export type GameSettlementKind = "normal" | "resignation";

export type GameFinalResult = {
  kind: GameSettlementKind;
  userPlayerId: string;
  opponentPlayerId: string;
  userScore: number;
  opponentScore: number;
  winnerPlayerId: string | null;
  isTie: boolean;
  userUnplayedPoints: number;
  opponentUnplayedPoints: number | null;
  userScoreAdjustment: number;
  opponentScoreAdjustment: number;
};

export type ReplayMode = "reference" | "ongoing" | "completed";

export type FirstPlayerRole = GameParticipantRole;

export type CreateGameInput = {
  opponentName?: string;
  firstPlayer?: FirstPlayerRole;
  dictionary?: "TWL" | "CSW";
};

export type UserGameSummary = {
  id: string;
  status: GameStatus;
  isPinned: boolean;
  opponentName: string;
  currentPlayerId: string | null;
  currentPlayerRole: GameParticipantRole | null;
  userScore: number;
  opponentScore: number;
  turnCount: number;
  endedReason: GameEndReason | null;
  endedAt: string | null;
  updatedAt: string;
};
