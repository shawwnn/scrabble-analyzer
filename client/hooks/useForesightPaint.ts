import { useEffect } from "react";
import type { ForesightMode } from "@/lib/sequential-foresight-queue";

export function useForesightPaint(mode: ForesightMode, visible: boolean) {
  useEffect(() => {
    if (!visible) return;
    const name = `foresight-${mode}`;
    const tap = performance.getEntriesByName(`${name}-tap`).at(-1);
    if (!tap) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        performance.measure(`${name}-first-paint`, { start: tap.startTime });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [mode, visible]);
}
