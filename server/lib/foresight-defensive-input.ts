import type { DefensiveForesightRequest } from "../../shared/foresight-defensive-contract.js";

export type DefensiveForesightContext = DefensiveForesightRequest & {
  bagCounts: ReadonlyMap<string, number>;
  endgame: boolean;
};

const DEFAULT_ENDGAME_THRESHOLD = 14;

export function normalizeDefensiveInput(
  input: DefensiveForesightRequest,
): DefensiveForesightContext {
  const bag = input.bag.map((letter) => letter.toUpperCase());
  const bagCounts = new Map<string, number>();
  for (const letter of bag) {
    bagCounts.set(letter, (bagCounts.get(letter) ?? 0) + 1);
  }
  const threshold = input.endgameThreshold ?? DEFAULT_ENDGAME_THRESHOLD;
  return {
    ...input,
    board: input.board.map((tile) => ({
      ...tile,
      letter: tile.letter.toUpperCase(),
    })),
    rack: input.rack.map((letter) => letter.toUpperCase()),
    bag,
    opponentRack: input.opponentRack?.map((letter) => letter.toUpperCase()),
    bagCounts,
    endgame: bag.length <= threshold,
  };
}

export function hasDefensiveEvidence(
  input: DefensiveForesightRequest,
): boolean {
  return Boolean(
    input.opponentMove || input.pendingMove || input.opponentRack?.length,
  );
}

export function hookTileCount(context: DefensiveForesightContext, letter: string) {
  return (context.bagCounts.get(letter) ?? 0) + (context.bagCounts.get("?") ?? 0);
}
