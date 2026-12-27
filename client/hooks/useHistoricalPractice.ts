import { useEffect, useState } from "react";
import { useBoardEditor } from "./useBoardEditor";
import { useBoardHints } from "./useBoardHints";
import { manualHintPosition, markRackDraft } from "@/lib/manual-hint-position";
import { analysisPositionKey } from "@/lib/shared-analysis-cache";
import type { historicalHintSource } from "@/lib/historical-hint-position";

export function useHistoricalPractice(
  gameId: string, source: NonNullable<ReturnType<typeof historicalHintSource>>, rack: string,
) {
  const editor = useBoardEditor(false, markRackDraft);
  const [override, setOverride] = useState("");
  useEffect(() => editor.load({}, rack), [rack]);
  const position = manualHintPosition({ ...source.board, ...editor.board }, editor.rack);
  const turn = "history:" + source.turn.id;
  const original = position && { ...position, turn };
  const key = original ? analysisPositionKey(turn, original.request) : "";
  const challenge = original && key === override
    ? { ...original, request: { ...original.request, allowInvalidBoardWords: true } } : original;
  const hints = useBoardHints("history:" + gameId + ":" + source.turn.id, challenge, 1280, setOverride);
  return { editor, hints };
}
