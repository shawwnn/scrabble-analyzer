import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SequentialForesightQueue,
  type ForesightMode,
  type ForesightQueueJob,
} from "./sequential-foresight-queue";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function job(
  mode: ForesightMode,
  positionKey: string,
  requestKey: string,
  execute: ForesightQueueJob["execute"],
): ForesightQueueJob {
  return { mode, positionKey, requestKey, execute };
}

async function flushQueue(): Promise<void> {
  for (let index = 0; index < 8; index += 1) await Promise.resolve();
}

describe("SequentialForesightQueue", () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ["offensive", "defensive"],
    ["defensive", "offensive"],
  ] as const)("runs %s before queued %s", async (firstMode, nextMode) => {
    const queue = new SequentialForesightQueue();
    const first = deferred<string>();
    let firstAborted = false;
    let nextStarted = false;
    queue.request(
      job(firstMode, "position", "first", (signal) => {
        signal.addEventListener("abort", () => (firstAborted = true));
        return first.promise;
      }),
    );
    queue.request(
      job(nextMode, "position", "next", async () => {
        nextStarted = true;
        return "next result";
      }),
    );
    expect(queue.getSnapshot().modes[nextMode].status).toBe("queued");
    expect(nextStarted).toBe(false);
    expect(firstAborted).toBe(false);

    first.resolve("first result");
    await flushQueue();
    expect(nextStarted).toBe(true);
    expect(queue.getSnapshot().modes[nextMode].status).toBe("completed");
    queue.dispose();
  });

  it("deduplicates rapid toggles and drops the queued mode when returning", async () => {
    const queue = new SequentialForesightQueue();
    const first = deferred<string>();
    let firstCalls = 0;
    let defensiveCalls = 0;
    const offensive = job("offensive", "position", "same", () => {
      firstCalls += 1;
      return first.promise;
    });
    const defensive = job("defensive", "position", "def", async () => {
      defensiveCalls += 1;
      return "defense";
    });
    queue.request(offensive);
    queue.request(defensive);
    queue.request(defensive);
    queue.request(offensive);
    expect(queue.getSnapshot().queuedMode).toBeNull();
    expect(queue.getSnapshot().modes.defensive.status).toBe("idle");
    expect(firstCalls).toBe(1);

    first.resolve("offense");
    await flushQueue();
    expect(defensiveCalls).toBe(0);
    expect(queue.getSnapshot().modes.offensive.status).toBe("completed");
    queue.dispose();
  });

  it("starts a repeatedly requested queued mode only once", async () => {
    const queue = new SequentialForesightQueue();
    const first = deferred<string>();
    let defensiveCalls = 0;
    queue.request(job("offensive", "position", "offense", () => first.promise));
    const defensive = job("defensive", "position", "defense", async () => {
      defensiveCalls += 1;
      return "defense result";
    });

    queue.request(defensive);
    queue.request(defensive);
    expect(queue.getSnapshot().queuedMode).toBe("defensive");
    expect(defensiveCalls).toBe(0);

    first.resolve("offense result");
    await flushQueue();
    expect(defensiveCalls).toBe(1);
    expect(queue.getSnapshot().modes.defensive.status).toBe("completed");
    queue.dispose();
  });

  it("keeps a queued same-mode request from being overwritten by active progress", async () => {
    const queue = new SequentialForesightQueue();
    const first = deferred<string>();
    let reportFirst: ((result: unknown) => void) | undefined;
    queue.request(
      job("offensive", "position", "first", (_signal, report) => {
        reportFirst = report;
        return first.promise;
      }),
    );
    queue.request(
      job("offensive", "position", "second", async () => "second result"),
    );
    reportFirst?.("first partial");
    expect(queue.getSnapshot().modes.offensive).toMatchObject({
      status: "queued",
      requestKey: "second",
      result: null,
    });

    first.resolve("first result");
    await flushQueue();
    expect(queue.getSnapshot().modes.offensive).toMatchObject({
      status: "completed",
      requestKey: "second",
      result: "second result",
    });
    queue.dispose();
  });

  it("starts the queued mode after a request failure", async () => {
    const queue = new SequentialForesightQueue();
    const first = deferred<string>();
    queue.request(job("offensive", "position", "fail", () => first.promise));
    queue.request(job("defensive", "position", "next", async () => "ok"));
    first.reject(new Error("offline"));
    await flushQueue();
    expect(queue.getSnapshot().modes.offensive.status).toBe("failed");
    expect(queue.getSnapshot().modes.offensive.error).toBe("offline");
    expect(queue.getSnapshot().modes.defensive.status).toBe("completed");
    queue.dispose();
  });

  it("aborts a timed-out request before starting the queued request", async () => {
    vi.useFakeTimers();
    const queue = new SequentialForesightQueue(10);
    let aborted = false;
    let nextStarted = false;
    queue.request(
      job("offensive", "position", "slow", (signal) => {
        signal.addEventListener("abort", () => (aborted = true));
        return new Promise(() => undefined);
      }),
    );
    queue.request(
      job("defensive", "position", "next", async () => {
        nextStarted = true;
        return "ok";
      }),
    );
    await vi.advanceTimersByTimeAsync(11);
    await flushQueue();
    expect(aborted).toBe(true);
    expect(queue.getSnapshot().modes.offensive.status).toBe("failed");
    expect(queue.getSnapshot().modes.offensive.error).toBe(
      "Analysis timed out. Try again.",
    );
    expect(nextStarted).toBe(true);
    expect(queue.getSnapshot().modes.defensive.status).toBe("completed");
    queue.dispose();
  });

  it("reuses completed results until the board or rack position changes", async () => {
    const queue = new SequentialForesightQueue();
    let calls = 0;
    const run = async () => {
      calls += 1;
      return "cached result";
    };
    queue.request(job("offensive", "board-a/rack-a", "input", run));
    await flushQueue();
    queue.request(job("offensive", "board-a/rack-a", "input", run));
    expect(calls).toBe(1);
    expect(queue.getSnapshot().modes.offensive.result).toBe("cached result");

    queue.setPositionKey("board-b/rack-a");
    expect(queue.getSnapshot().modes.offensive.status).toBe("idle");
    queue.request(job("offensive", "board-b/rack-a", "input", run));
    await flushQueue();
    expect(calls).toBe(2);

    queue.setPositionKey("board-b/rack-b");
    queue.request(job("offensive", "board-b/rack-b", "input", run));
    await flushQueue();
    expect(calls).toBe(3);
    queue.dispose();
  });

  it("ignores stale progress and results after the position changes", async () => {
    const queue = new SequentialForesightQueue();
    const oldRequest = deferred<string>();
    let oldProgress: ((result: unknown) => void) | undefined;
    let oldAborted = false;
    queue.request(
      job("offensive", "board-a/rack-a", "old", (signal, report) => {
        oldProgress = report;
        signal.addEventListener("abort", () => (oldAborted = true));
        return oldRequest.promise;
      }),
    );
    queue.setPositionKey("board-b/rack-b");
    expect(oldAborted).toBe(true);
    queue.request(
      job("defensive", "board-b/rack-b", "new", async () => "new result"),
    );
    oldProgress?.("stale partial");
    oldRequest.resolve("stale result");
    await flushQueue();
    expect(queue.getSnapshot().modes.offensive.result).toBeNull();
    expect(queue.getSnapshot().modes.defensive.result).toBe("new result");
    expect(queue.getSnapshot().modes.defensive.status).toBe("completed");
    queue.dispose();
  });
});
