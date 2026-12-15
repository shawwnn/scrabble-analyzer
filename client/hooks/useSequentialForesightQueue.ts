import { useEffect, useRef, useSyncExternalStore } from "react";
import { SequentialForesightQueue } from "@/lib/sequential-foresight-queue";

export function useSequentialForesightQueue(positionKey: string) {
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
