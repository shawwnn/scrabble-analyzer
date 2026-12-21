import type { HintNotice } from "@/hooks/useHintFeedback";
import type { HintSession } from "./hint-session";

export const warning = (text: string): HintNotice => ({ tone: "warning", text });

export function checkNotice(result: NonNullable<Awaited<ReturnType<HintSession["check"]>>>): HintNotice {
  if ("message" in result) {
    return { tone: result.status === "success" ? "success" : "warning", text: result.message };
  }
  return warning({
    empty: "Place a move first.",
    blank: "Assign your blank tile first.",
    invalid: "Check your tile placement.",
    "invalid-word": "One or more words are invalid.",
    unverified: "Unable to verify this move.",
  }[result.status]);
}

export function clueNotice(
  result: NonNullable<Awaited<ReturnType<HintSession["hint"]>>>,
  previous: number,
): HintNotice {
  if (!result.hasPlays) return warning("No playable words found.");
  if (!result.messages.length) return warning("No further hints available.");
  return {
    tone: "hint",
    text: result.messages[0],
    recap: result.unlocked <= previous ? result.messages : undefined,
  };
}
