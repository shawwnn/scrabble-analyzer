import { useCallback } from "react";
import { HintButton } from "@/components/HintButton";
import { HintRecap, HintStrip } from "@/components/HintNotice";
import type { HintPosition } from "@/lib/hint-session";
import { useHintSession } from "./useHintSession";

export function useCompactHints(scope: string, position: HintPosition | null, width: 1024 | 1280) {
  const { notice, sequence, dismiss, busy, run, reset } = useHintSession(scope, position);
  const tap = useCallback(() => void run(false), [run]);
  const check = useCallback(() => void run(true), [run]);

  return {
    reset,
    button(disabled: boolean, analyzing = false) {
      return (
        <>
          <HintButton tap={tap} check={check} disabled={!position || disabled}
            busy={busy || analyzing} width={width} />
          {notice?.recap && <HintRecap clues={notice.recap} dismiss={dismiss} />}
        </>
      );
    },
    strip: (preview = false) => notice && !notice.recap
      ? <HintStrip key={sequence} notice={notice} height={preview || width === 1024 ? "h-7" : "h-11"} />
      : null,
  };
}
