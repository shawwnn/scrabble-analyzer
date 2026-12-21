import { useEffect, useMemo, useState } from "react";
import type { BoardTileInput, DictionaryName } from "@shared/api";
import type {
  BingoHookLine,
  HookDetectorResponse,
} from "@shared/hook-detector";

export function useHookDetector(board: BoardTileInput[]) {
  const [open, setOpen] = useState(false);
  const [dictionary, setDictionary] = useState<DictionaryName>("CSW2024");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: HookDetectorResponse;
    error?: string;
  }>();
  const [selection, setSelection] = useState<{ key: string; id: string }>();
  const boardKey = JSON.stringify(
    [...board].sort((a, b) => a.row - b.row || a.col - b.col),
  );
  const key = JSON.stringify([boardKey, dictionary, attempt]);
  const request = useMemo(
    () => JSON.stringify({ board: JSON.parse(boardKey), dictionary }),
    [boardKey, dictionary],
  );

  useEffect(() => {
    if (!open || result?.key === key) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/hook-detector", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: request,
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? "Hook detection failed.");
        if (!controller.signal.aborted)
          setResult({ key, data: body as HookDetectorResponse });
      } catch (error) {
        if (!controller.signal.aborted)
          setResult({
            key,
            error:
              error instanceof Error ? error.message : "Hook detection failed.",
          });
      }
    })();
    return () => controller.abort();
  }, [open, key, request, result?.key]);

  const current = result?.key === key ? result : undefined;
  const selected =
    selection?.key === key
      ? current?.data?.lines.find((line) => line.id === selection.id)
      : undefined;
  function select(line: BingoHookLine) {
    setSelection({ key, id: line.id });
    setOpen(false);
  }
  return {
    open,
    setOpen,
    dictionary,
    setDictionary,
    select,
    selected,
    data: current?.data,
    error: current?.error,
    loading: open && !current,
    retry: () => setAttempt((value) => value + 1),
    clear: () => setSelection(undefined),
  };
}
