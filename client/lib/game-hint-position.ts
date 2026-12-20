import { boardToAnalysisInput } from "./analysis-input";
import type { BoardTile } from "./game-data";
import { getAnalysisRackLetters, type RackLetterTile } from "./game-rack";
import type { HintPosition } from "./hint-session";
import { initialAnalysis } from "./initial-analysis";

/** Use game.board and the live turn key, never a historical or projected board. */
export function gameHintPosition(
  turn: string,
  board: Record<string, BoardTile>,
  rack: readonly RackLetterTile[],
  pending: Record<string, BoardTile>,
  override = false,
): HintPosition | null {
  const letters = getAnalysisRackLetters(rack, pending);
  if (!turn || !letters.length || letters.length > 7) return null;
  const request = initialAnalysis(boardToAnalysisInput(board), [...letters], override);
  return { turn, request, tiles: boardToAnalysisInput(pending) };
}
