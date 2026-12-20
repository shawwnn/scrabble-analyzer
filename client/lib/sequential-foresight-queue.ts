export type ForesightMode = "offensive" | "defensive";
export type ForesightQueueStatus =
  | "idle"
  | "queued"
  | "processing"
  | "completed"
  | "failed";

export type ForesightQueueModeState = {
  status: ForesightQueueStatus;
  result: unknown | null;
  error: string | null;
  requestKey: string | null;
};

export type ForesightQueueSnapshot = {
  positionKey: string;
  activeMode: ForesightMode | null;
  queuedMode: ForesightMode | null;
  modes: Record<ForesightMode, ForesightQueueModeState>;
};

export type ForesightQueueJob = {
  mode: ForesightMode;
  positionKey: string;
  requestKey: string;
  execute: (
    signal: AbortSignal,
    onProgress: (result: unknown) => void,
    scope?: "expanded" | "selected",
  ) => Promise<unknown>;
};

function emptyModeState(): ForesightQueueModeState {
  return { status: "idle", result: null, error: null, requestKey: null };
}

type QueuedJob = { id: number; revision: number; job: ForesightQueueJob };
type ActiveJob = QueuedJob & { controller: AbortController };

export class SequentialForesightQueue {
  private revision = 0;
  private nextId = 0;
  private active: ActiveJob | null = null;
  private queued: QueuedJob | null = null;
  private disposed = false;
  private cache = new Map<string, unknown>();
  private listeners = new Set<() => void>();
  private snapshot: ForesightQueueSnapshot = {
    positionKey: "",
    activeMode: null,
    queuedMode: null,
    modes: { offensive: emptyModeState(), defensive: emptyModeState() },
  };

  constructor(private readonly timeoutMs = 120_000) {}

  getSnapshot = (): ForesightQueueSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  setPositionKey(positionKey: string): void {
    if (positionKey === this.snapshot.positionKey) return;
    this.revision += 1;
    this.active?.controller.abort(new Error("Board or rack changed."));
    this.cache.clear();
    this.queued = null;
    this.snapshot = {
      positionKey,
      activeMode: this.active?.job.mode ?? null,
      queuedMode: null,
      modes: { offensive: emptyModeState(), defensive: emptyModeState() },
    };
    this.emit();
  }

  request(job: ForesightQueueJob): void {
    if (this.disposed) return;
    performance.mark(`foresight-${job.mode}-tap`);
    this.setPositionKey(job.positionKey);
    const revision = this.revision;
    const cached = this.cache.get(this.cacheKey(job));
    if (cached !== undefined) {
      this.clearQueued();
      this.updateMode(job.mode, {
        status: "completed",
        result: cached,
        error: null,
        requestKey: job.requestKey,
      });
      return;
    }

    if (this.matches(this.active, job, revision)) {
      this.clearQueued();
      return;
    }
    if (this.active) {
      if (this.matches(this.queued, job, revision)) return;
      this.clearQueued();
      this.queued = { id: ++this.nextId, revision, job };
      this.updateMode(job.mode, {
        status: "queued",
        result: null,
        error: null,
        requestKey: job.requestKey,
      });
      this.publish({ queuedMode: job.mode });
      return;
    }
    this.start(job, revision);
  }

  clearQueuedMode(mode: ForesightMode): void {
    if (this.queued?.job.mode === mode) this.clearQueued();
  }

  dispose(): void {
    this.disposed = true;
    this.active?.controller.abort();
    this.queued = null;
    this.listeners.clear();
  }

  private cacheKey(job: ForesightQueueJob): string {
    return JSON.stringify([job.positionKey, job.mode, job.requestKey]);
  }

  private matches(
    entry: QueuedJob | null,
    job: ForesightQueueJob,
    revision: number,
  ): boolean {
    return Boolean(
      entry &&
        entry.revision === revision &&
        entry.job.mode === job.mode &&
        entry.job.positionKey === job.positionKey &&
        entry.job.requestKey === job.requestKey,
    );
  }

  private clearQueued(): void {
    if (!this.queued) return;
    const mode = this.queued.job.mode;
    this.queued = null;
    if (this.snapshot.modes[mode].status === "queued") {
      this.updateMode(mode, emptyModeState());
    }
    this.publish({ queuedMode: null });
  }

  private start(job: ForesightQueueJob, revision: number): void {
    const active: ActiveJob = {
      id: ++this.nextId,
      revision,
      job,
      controller: new AbortController(),
    };
    this.active = active;
    this.updateMode(job.mode, {
      status: "processing",
      result: null,
      error: null,
      requestKey: job.requestKey,
    });
    this.publish({ activeMode: job.mode, queuedMode: null });
    void this.run(active);
  }

  private async run(active: ActiveJob): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        const error = new Error("Analysis timed out. Try again.");
        reject(error);
        active.controller.abort(error);
      }, this.timeoutMs);
    });
    const aborted = new Promise<never>((_resolve, reject) => {
      active.controller.signal.addEventListener(
        "abort",
        () =>
          reject(
            active.controller.signal.reason ?? new Error("Analysis stopped."),
          ),
        { once: true },
      );
    });
    try {
      const result = await Promise.race([
        active.job.execute(active.controller.signal, (progress) => {
          if (!this.isCurrent(active)) return;
          const state = this.snapshot.modes[active.job.mode];
          if (state.requestKey !== active.job.requestKey) return;
          this.updateMode(active.job.mode, { ...state, result: progress });
        }),
        timeout,
        aborted,
      ]);
      if (this.isCurrent(active)) {
        this.cache.set(this.cacheKey(active.job), result);
        if (
          this.snapshot.modes[active.job.mode].requestKey ===
          active.job.requestKey
        ) {
          this.updateMode(active.job.mode, {
            status: "completed",
            result,
            error: null,
            requestKey: active.job.requestKey,
          });
        }
      }
    } catch (reason) {
      if (
        this.isCurrent(active) &&
        this.snapshot.modes[active.job.mode].requestKey === active.job.requestKey
      ) {
        this.updateMode(active.job.mode, {
          ...this.snapshot.modes[active.job.mode],
          status: "failed",
          error: reason instanceof Error ? reason.message : "Analysis failed.",
        });
      }
    } finally {
      if (timer) clearTimeout(timer);
      if (this.active?.id !== active.id) return;
      this.active = null;
      const next = this.queued;
      this.queued = null;
      if (
        next &&
        next.revision === this.revision &&
        next.job.positionKey === this.snapshot.positionKey
      ) {
        this.start(next.job, next.revision);
      } else {
        this.publish({ activeMode: null, queuedMode: null });
      }
    }
  }

  private isCurrent(active: ActiveJob): boolean {
    return (
      !this.disposed &&
      this.active?.id === active.id &&
      active.revision === this.revision &&
      active.job.positionKey === this.snapshot.positionKey
    );
  }

  private updateMode(
    mode: ForesightMode,
    state: ForesightQueueModeState,
  ): void {
    this.snapshot = {
      ...this.snapshot,
      modes: { ...this.snapshot.modes, [mode]: state },
    };
    this.emit();
  }

  private publish(patch: Partial<ForesightQueueSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
