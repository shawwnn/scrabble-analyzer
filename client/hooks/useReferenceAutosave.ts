import { useCallback, useEffect, useRef } from "react";

export function useReferenceAutosave(
  snapshot: string, enabled: boolean, save: () => Promise<void>, delay = 900,
): () => Promise<void> {
  const saveRef = useRef(save);
  const running = useRef(false);
  const pending = useRef(false);
  const followUp = useRef<number | null>(null);
  const enabledRef = useRef(enabled);
  saveRef.current = save;
  enabledRef.current = enabled;

  useEffect(() => () => {
    if (followUp.current !== null) window.clearTimeout(followUp.current);
  }, []);

  const flush = useCallback(async (): Promise<void> => {
    if (running.current) {
      pending.current = true;
      return;
    }
    running.current = true;
    try {
      await saveRef.current();
    } finally {
      running.current = false;
      if (pending.current && enabledRef.current) {
        pending.current = false;
        followUp.current = window.setTimeout(() => void flush(), delay);
      }
    }
  }, [delay]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => void flush(), delay);
    return () => window.clearTimeout(timer);
  }, [snapshot, enabled, delay, flush]);
  return flush;
}
