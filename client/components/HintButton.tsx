import { Lightbulb, LoaderCircle } from "lucide-react";
import { useLayoutEffect, useMemo, useState, type Ref } from "react";
import { CHECK_HOLD_MS, hintPress } from "@/lib/hint-press";

export function HintButton({ tap, check, disabled, busy, width, buttonRef }: {
  buttonRef: Ref<HTMLButtonElement>;
  tap: () => void;
  check: () => void;
  disabled: boolean;
  busy: boolean;
  width: 1024 | 1280;
}) {
  const [holding, setHolding] = useState(false);
  const press = useMemo(() => hintPress(tap, check, setHolding), [tap, check]);
  useLayoutEffect(() => {
    const desktop = window.matchMedia(`(min-width: ${width}px)`);
    desktop.addEventListener("change", press.cancel);
    window.addEventListener("blur", press.cancel);
    return () => {
      press.cancel();
      desktop.removeEventListener("change", press.cancel);
      window.removeEventListener("blur", press.cancel);
    };
  }, [press, width, disabled, busy]);

  return (
    <button ref={buttonRef}
      type="button" aria-label="Hint" data-action-id="hint" disabled={disabled || busy} aria-busy={busy}
      className="relative grid h-12 w-12 shrink-0 touch-manipulation select-none place-items-center rounded-lg
        border bg-background text-foreground disabled:opacity-50 max-[360px]:h-10 max-[360px]:w-10"
      onContextMenu={event => event.preventDefault()}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press.begin();
      }}
      onPointerMove={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) press.cancel();
      }}
      onPointerCancel={press.cancel}
      onLostPointerCapture={press.cancel}
      onPointerUp={event => { if (event.isPrimary && event.button === 0) press.release(); }}
      onClick={event => { if (event.detail === 0) tap(); }}
    >
      {holding && (
        <svg aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2.5"
          className="pointer-events-none absolute size-9 -rotate-90 text-teal-700 dark:text-teal-300">
          <circle cx="18" cy="18" r="16" opacity=".18" />
          <circle cx="18" cy="18" r="16" pathLength="1" strokeDasharray="1" strokeLinecap="round"
            className="hint-hold" style={{ animationDuration: `${CHECK_HOLD_MS}ms` }} />
        </svg>
      )}
      {busy ? <LoaderCircle className="size-5 animate-spin" /> : <Lightbulb className="size-5" />}
    </button>
  );
}
