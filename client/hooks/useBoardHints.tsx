import DictionaryWarningDialog from "@/components/DictionaryWarningDialog";
import { CircleCheck, Lightbulb, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCallback, useRef } from "react";
import { HintButton } from "@/components/HintButton";
import { HintRecap, HintStrip } from "@/components/HintNotice";
import type { HintPosition } from "@/lib/hint-session";
import { useHintSession } from "./useHintSession";

export function useBoardHints(scope: string, position: HintPosition | null, width: 1024 | 1280,
  setOverride?: (value: string) => void,
) {
  const { notice, sequence, dismiss, busy, run, reset, prompt, approve, cancel } = useHintSession(scope, position);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tap = useCallback(() => void run(false), [run]);
  const check = useCallback(() => void run(true), [run]);

  const recap = prompt && setOverride ? (
    <DictionaryWarningDialog open issues={prompt.issues}
      description="Some board words are missing from the selected dictionaries. Analysis may miss plays."
      continueLabel={prompt.check ? "Check anyway" : "Show hint anyway"}
      onOpenChange={open => { if (!open) cancel(); }}
      onContinue={() => approve(setOverride)}
    />
  ) : notice?.recap && (
    <HintRecap clues={notice.recap} dismiss={dismiss}
      restoreFocus={() => buttonRef.current?.focus({ preventScroll: true })} />
  );

  return {
    reset,
    desktop(disabled: boolean, analyzing: boolean) {
      const loading = busy || analyzing;
      const common = {
        disabled: disabled || !position,
        "aria-disabled": disabled || !position || loading,
        "aria-busy": loading,
        className: "rounded-xl font-semibold aria-disabled:opacity-50",
      };
      return (
        <div className="flex gap-2">
          <Button {...common} ref={buttonRef} type="button" variant="outline" data-action-id="hint"
            onClick={() => { if (!loading) tap(); }}>
            {loading ? <LoaderCircle className="animate-spin" /> : <Lightbulb />} Hint
          </Button>
          <Button {...common} type="button" variant="outline" data-action-id="check"
            onClick={() => { if (!loading) check(); }}>
            <CircleCheck /> Check
          </Button>
          {recap}
        </div>
      );
    },
    button(disabled: boolean, analyzing = false) {
      return (
        <>
          <HintButton buttonRef={buttonRef} tap={tap} check={check} disabled={!position || disabled}
            busy={busy || analyzing} width={width} />
          {recap}
        </>
      );
    },
    strip: (preview = false) => notice && !notice.recap
      ? <HintStrip key={sequence} notice={notice} height={preview || width === 1024 ? "h-7" : "h-11"} />
      : null,
  };
}
