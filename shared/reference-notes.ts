export type PlayType = "offensive" | "defensive";

export type ReferenceNotes = {
  reason?: string;
  foresight_note?: string;
  play_type?: PlayType;
};

export function readReferenceNotes(value: Record<string, unknown>): ReferenceNotes {
  const reason = typeof value.reason === "string" ? value.reason : undefined;
  const foresight = value.foresight_note ?? value.foresightNote;
  const foresight_note = typeof foresight === "string" ? foresight : undefined;
  const play_type = value.play_type === "offensive" || value.play_type === "defensive"
    ? value.play_type : undefined;
  return { reason, foresight_note, play_type };
}

export function validateReferenceNotes(
  value: Record<string, unknown>, options: { allowIncompletePlayType?: boolean } = {},
): string | null {
  if (value.reason !== undefined && typeof value.reason !== "string") return "Reason must be text.";
  if (value.foresight_note !== undefined && typeof value.foresight_note !== "string") {
    return "Foresight note must be text.";
  }
  if (!options.allowIncompletePlayType && typeof value.foresight_note === "string" &&
      value.foresight_note.trim() &&
      value.play_type !== "offensive" && value.play_type !== "defensive") {
    return "Choose Offensive or Defensive for the Foresight note.";
  }
  if (value.play_type !== undefined && value.play_type !== "offensive" && value.play_type !== "defensive") {
    return "Play type must be Offensive or Defensive.";
  }
  return null;
}
