import { useEffect, useRef, useSyncExternalStore } from "react";
import { SequentialForesightQueue, type ForesightQueueJob } from "@/lib/sequential-foresight-queue";

export function useForesightLane(positionKey: string) {
  const queueRef = useRef<SequentialForesightQueue | null>(null);
  if (!queueRef.current) queueRef.current = new SequentialForesightQueue();
  const queue = queueRef.current;
  const snapshot = useSyncExternalStore(
    queue.subscribe,
    queue.getSnapshot,
    queue.getSnapshot,
  );

  useEffect(() => queue.setPositionKey(positionKey), [positionKey, queue]);
  useEffect(() => () => queue.dispose(), [queue]);

  return { queue, snapshot };
}

export function useForesightModes(positionKey: string) {
  const offensive = useForesightLane(positionKey);
  const defensive = useForesightLane(positionKey);
  return {
    queue: {
      request(job: ForesightQueueJob) {
        const lane = job.mode === "offensive" ? offensive : defensive;
        lane.queue.request(job);
      },
    },
    snapshot: {
      modes: {
        offensive: offensive.snapshot.modes.offensive,
        defensive: defensive.snapshot.modes.defensive,
      },
    },
  };
}
