import type { ForesightResponse } from "@shared/foresight";
import type { ForesightQueueJob } from "@/lib/sequential-foresight-queue";
import { useForesightLane } from "./useSequentialForesightQueue";

function useSearch(job: ForesightQueueJob | null, scope: "selected" | "expanded") {
  const key = job ? JSON.stringify([job.positionKey, job.requestKey]) : "";
  const { queue, snapshot } = useForesightLane(key);
  const state = snapshot.positionKey === key ? snapshot.modes.offensive : null;
  return {
    result: state?.result as ForesightResponse | null,
    busy: state?.status === "processing" || state?.status === "queued",
    error: state?.error,
    run: () => {
      if (!job) return;
      queue.request({
        ...job,
        positionKey: key,
        execute: (signal, progress) => job.execute(signal, progress, scope),
      });
    },
  };
}

export function useExpandedForesight(job: ForesightQueueJob | null) {
  const expanded = useSearch(job, "expanded");
  const selected = useSearch(job, "selected");
  return { ...expanded, selected };
}
