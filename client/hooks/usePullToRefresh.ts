import { useEffect, useRef, useState, type RefObject } from "react";

export const PULL_REFRESH_THRESHOLD = 72;
const MAX_DISTANCE = 112;
const START_SLOP = 4;

type PullState = "idle" | "pulling" | "ready" | "refreshing";

type Options = {
  sectionRef: RefObject<HTMLElement>;
  enabled: boolean;
  blocked?: boolean;
  allowBoardCells?: boolean;
  hasUnsavedChanges?: boolean;
  onConfirm?: () => void;
};

/** Touch refresh for a page's main surface. Portaled dialogs stay outside it. */
export function usePullToRefresh({
  sectionRef,
  enabled,
  blocked = false,
  allowBoardCells = false,
  hasUnsavedChanges = false,
  onConfirm,
}: Options) {
  const [distance, setDistance] = useState(0);
  const [state, setState] = useState<PullState>("idle");
  const refreshing = useRef(false);
  const timers = useRef<number[]>([]);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => {
    const surface = sectionRef.current?.closest("main");
    if (!enabled || blocked || !surface) return;

    let start: Touch | undefined;
    let pulled = 0;
    const scrollTop = () => document.scrollingElement?.scrollTop ?? window.scrollY;

    function reset() {
      start = undefined;
      pulled = 0;
      setDistance(0);
      setState("idle");
    }

    function onStart(event: TouchEvent) {
      if (refreshing.current) return;
      if (start) reset();
      const touch = event.touches[0];
      const target = event.target;
      if (event.touches.length !== 1 || !touch || scrollTop() > 1 ||
        touch.clientY > window.innerHeight * 0.5) return;
      if (target instanceof Element &&
        !(allowBoardCells && target.closest("[data-board-cell='true']")) &&
        target.closest("button, a, input, textarea, select, [contenteditable='true']")) return;
      start = touch;
    }

    function onMove(event: TouchEvent) {
      if (!start) return;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || !touch || touch.identifier !== start.identifier ||
        scrollTop() > 1 || !event.cancelable) {
        reset();
        return;
      }
      const dx = touch.clientX - start.clientX;
      const dy = touch.clientY - start.clientY;
      if (!pulled && Math.max(Math.abs(dx), Math.abs(dy)) < START_SLOP) return;
      if (dy <= 0 || (!pulled && Math.abs(dx) > dy)) {
        reset();
        return;
      }
      event.preventDefault();
      pulled = Math.min(MAX_DISTANCE, Math.round(dy * 0.55));
      setDistance(pulled);
      setState(pulled >= PULL_REFRESH_THRESHOLD ? "ready" : "pulling");
    }

    function onEnd(event: TouchEvent) {
      if (!start) return;
      if (event.touches.length > 0 || scrollTop() > 1 || pulled < PULL_REFRESH_THRESHOLD) {
        reset();
        return;
      }
      start = undefined;
      if (hasUnsavedChanges) {
        reset();
        onConfirm?.();
        return;
      }
      setDistance(PULL_REFRESH_THRESHOLD);
      setState("refreshing");
      refreshing.current = true;
      timers.current.push(window.setTimeout(() => {
        window.location.reload();
        // Rearm if a standalone PWA keeps the document alive.
        timers.current.push(window.setTimeout(() => {
          refreshing.current = false;
          reset();
        }, 1200));
      }, 180));
    }

    function onCancel() {
      if (start) reset();
    }

    surface.addEventListener("touchstart", onStart, { passive: true });
    surface.addEventListener("touchmove", onMove, { passive: false });
    surface.addEventListener("touchend", onEnd, { passive: true });
    surface.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      surface.removeEventListener("touchstart", onStart);
      surface.removeEventListener("touchmove", onMove);
      surface.removeEventListener("touchend", onEnd);
      surface.removeEventListener("touchcancel", onCancel);
      if (start) reset();
    };
  }, [sectionRef, enabled, blocked, allowBoardCells, hasUnsavedChanges, onConfirm]);

  return { distance, state };
}
