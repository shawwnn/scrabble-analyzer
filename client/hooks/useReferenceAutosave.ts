import { useEffect, useRef } from "react";

export function useReferenceAutosave(
  snapshot: string, enabled: boolean, save: () => Promise<void>, delay = 900,
): void {
  const saveRef = useRef(save);
  const running = useRef(false);
  const pending = useRef(false);
  const followUp = useRef<number | null>(null);
  saveRef.current = save;

  useEffect(() => () => {
    if (followUp.current !== null) window.clearTimeout(followUp.current);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (running.current) {
      pending.current = true;
      return;
    }
    const timer = window.setTimeout(async () => {
      running.current = true;
      try {
        await saveRef.current();
      } finally {
        running.current = false;
        if (pending.current) {
          pending.current = false;
          followUp.current = window.setTimeout(() => saveRef.current(), delay);
        }
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [snapshot, enabled, delay]);
}
