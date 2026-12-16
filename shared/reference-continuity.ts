export type ReferenceBoard = Record<string, string | { letter: string; blank?: boolean }>;

export type ContinuityIssue = { turn: number; message: string; severity: "error" | "warning" };
type Turn = {
  turn: number;
  sequenceStart?: "empty" | "free-form";
  boardBefore?: ReferenceBoard;
  boardAfter?: ReferenceBoard;
  played?: { tiles?: Array<{ coordinate: string; letter: string }> };
};

function sameBoard(left: ReferenceBoard, right: ReferenceBoard): boolean {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  return [...keys].every((key) => JSON.stringify(left[key]) === JSON.stringify(right[key]));
}

export function checkContinuity(turns: Turn[]): ContinuityIssue[] {
  const issues: ContinuityIssue[] = [];
  for (const [index, turn] of turns.entries()) {
    const previous = turns[index - 1];
    if (previous && !turn.sequenceStart) {
      if (!previous.boardAfter || !turn.boardBefore) {
        issues.push({ turn: turn.turn, severity: "warning", message: "Board history is incomplete." });
      } else if (!sameBoard(previous.boardAfter, turn.boardBefore)) {
        issues.push({ turn: turn.turn, severity: "warning", message: "Starting board differs from previous turn." });
      }
    }
    if (turn.played?.tiles?.length && turn.boardAfter) {
      for (const tile of turn.played.tiles) {
        const cell = turn.boardAfter[tile.coordinate];
        const letter = typeof cell === "string" ? cell : cell?.letter;
        if (letter !== tile.letter) {
          issues.push({ turn: turn.turn, severity: "error", message: `Played tile missing at ${tile.coordinate}.` });
        }
      }
    }
  }
  return issues;
}

export function draftContinuityError(turns: Turn[], acknowledged: boolean): string | null {
  const issues = checkContinuity(turns);
  if (issues.some((issue) => issue.severity === "error"))
    return "A recorded tile is missing from the board. Check this turn before saving.";
  if (issues.length > 0 && !acknowledged) return "Check the board history warning before saving.";
  return null;
}
