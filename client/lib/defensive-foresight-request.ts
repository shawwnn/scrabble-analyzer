import type { AnalyzeResponse, Move } from "@shared/api";
import type { DefensiveForesightRequest } from "@shared/foresight-defensive-contract";

export type DefensiveMoveEvidence = "pending" | "opponent";

export function createDefensiveForesightRequest(
  position: AnalyzeResponse,
  move: Move,
  bag: string[],
  evidence: DefensiveMoveEvidence = "pending",
): DefensiveForesightRequest {
  return {
    board: position.board,
    rack: position.rack,
    dictionary: position.dictionary,
    candidates: position.suggestions.slice(0, 10),
    bag,
    ...(evidence === "opponent"
      ? { opponentMove: move }
      : { pendingMove: move }),
  };
}
