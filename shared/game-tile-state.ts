import type { GameParticipantRole } from "./game";

export type GameTileState = {
  physicalBagCount: number;
  opponentRackCount: number;
  initialUserSlots: number;
};

export const newGameTileState = (): GameTileState => ({
  physicalBagCount: 86,
  opponentRackCount: 7,
  initialUserSlots: 7,
});

export function validTileState(state: GameTileState, unseenCount: number): boolean {
  return [state.physicalBagCount, state.opponentRackCount, state.initialUserSlots]
    .every(Number.isInteger) &&
    state.physicalBagCount >= 0 && state.physicalBagCount <= 100 &&
    state.opponentRackCount >= 0 && state.opponentRackCount <= 7 &&
    state.initialUserSlots >= 0 && state.initialUserSlots <= 7 &&
    state.physicalBagCount + state.opponentRackCount + state.initialUserSlots === unseenCount;
}

export function enterInitialUserTiles(state: GameTileState, count: number): GameTileState {
  return { ...state, initialUserSlots: Math.max(0, state.initialUserSlots - count),
    physicalBagCount: state.physicalBagCount - Math.max(0, count - state.initialUserSlots) };
}

export function advanceTileState(
  state: GameTileState, role: GameParticipantRole, played: number,
): GameTileState {
  const draw = Math.min(played, state.physicalBagCount);
  return { ...state, physicalBagCount: state.physicalBagCount - draw,
    opponentRackCount: role === "opponent" ? state.opponentRackCount - played + draw : state.opponentRackCount };
}

export function reconcileTileState(
  unseenCount: number, physicalBagCount: number, initialUserSlots: number,
): GameTileState | null {
  const state = { physicalBagCount, initialUserSlots,
    opponentRackCount: unseenCount - physicalBagCount - initialUserSlots };
  return validTileState(state, unseenCount) ? state : null;
}
