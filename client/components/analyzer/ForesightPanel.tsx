import ForesightDrawPlays from "./ForesightDrawPlays";
import { ChevronDown, LoaderCircle, Telescope } from "lucide-react";
import type { useExpandedForesight } from "@/hooks/useExpandedForesight";
import { useForesightPaint } from "@/hooks/useForesightPaint";
import { useEffect, useState } from "react";
import type { Move } from "@shared/api";
import {
  groupForesightScenarios,
  type ForesightResponse,
} from "@shared/foresight";
import ForesightCandidateGroupSummary from "./ForesightCandidateGroupSummary";
import {
  foresightStageCopy,
  isForesightBusy,
  type ForesightPanelStage,
} from "./foresight-panel-model";

type Props = {
  open: boolean;
  stage: ForesightPanelStage;
  onRun: () => void;
  onToggle: () => void;
  className?: string;
  expanded?: ReturnType<typeof useExpandedForesight>;
  result?: ForesightResponse | null;
  errorMessage?: string;
  disabled?: boolean;
  blockedMessage?: string;
  showTrigger?: boolean;
  showHeading?: boolean;
  onPreviewMove?: (move: Move) => void;
  previewDisabled?: boolean;
};
export default function ForesightPanel({
  open,
  stage,
  onRun,
  onToggle,
  className = "",
  expanded,
  result = null,
  errorMessage,
  disabled = false,
  blockedMessage,
  showTrigger = true,
  showHeading = true,
  onPreviewMove,
  previewDisabled = false,
}: Props) {
  const selected = expanded?.selected;
  const evidence = selected?.result?.selectedGroup ?? expanded?.result?.selectedGroup;
  const busy = isForesightBusy(stage);
  const groups =
    result?.candidateGroups ??
    (result ? groupForesightScenarios(result.scenarios) : []);
  useForesightPaint("offensive", open && (groups.length > 0 || result?.status === "unavailable"));
  const [openExpandedId, setOpenExpandedId] = useState<string | null>(null);
  const [openCandidateId, setOpenCandidateId] = useState<
    string | null | undefined
  >(undefined);

  useEffect(() => {
    if (!result) {
      setOpenCandidateId(undefined);
      setOpenExpandedId(null);
    }
  }, [result]);

  return (
    <section
      className={[
        "rounded-xl border border-premium-tl/40 bg-premium-tl/5 p-3",
        className,
      ].join(" ")}
    >
      {showHeading && (
        <div className="flex items-center gap-2">
          {showTrigger ? (
            <button
              type="button"
              data-action-id="foresight"
              onClick={onRun}
              disabled={busy || disabled}
              className={[
                "inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2",
                "rounded-lg bg-premium-tl px-3 text-sm font-bold text-white",
                "disabled:cursor-wait disabled:opacity-60",
              ].join(" ")}
            >
              {busy ? (
                <LoaderCircle
                  className="h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Telescope className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{busy ? foresightStageCopy[stage] : "Foresight"}</span>
            </button>
          ) : (
            <p className="min-w-0 flex-1 text-sm font-bold text-foreground">
              Foresight
            </p>
          )}
          {open && (
            <button
              type="button"
              onClick={onToggle}
              aria-label="Collapse Foresight"
              className="rounded-lg border border-border bg-background p-2 text-muted-foreground"
            >
              <ChevronDown className="h-4 w-4 rotate-180" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {disabled && !busy && blockedMessage && (
        <p className="mt-2 text-xs text-muted-foreground">{blockedMessage}</p>
      )}
      {open && (
        <div className="mt-3 space-y-1 text-sm" aria-live="polite">
          <div className="flex items-center gap-2">
            {busy && (
              <LoaderCircle
                className="h-4 w-4 animate-spin"
                aria-label="Searching"
              />
            )}
            <p className="font-semibold text-foreground">
              {foresightStageCopy[stage]}
            </p>
          </div>
          {errorMessage && (
            <p role="alert" className="text-xs text-destructive">
              {errorMessage}
            </p>
          )}
          {expanded && !previewDisabled && result?.scope === "quick" && (
            <>
              {groups[0] && (
                <button
                  type="button" data-action-id="foresight-draws"
                  className="min-h-11 w-full rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground"
                  disabled={disabled || selected.busy || Boolean(selected.result?.selectedGroup)}
                  onClick={selected.run}
                >
                  {selected.busy ? "Checking draws…" : `Check draws for ${groups[0].currentMove.word}`}
                </button>
              )}
              {selected.error && <p role="alert">{selected.error}</p>}
              {evidence && (
                <details open key={evidence.id} className="rounded-lg border px-2">
                  <summary className="cursor-pointer py-3 text-sm font-semibold">
                    {evidence.currentMove.word} · {selected.result?.selectedGroup
                      ? "One-tile plays and two-tile bingos"
                      : "One-tile bingos"}
                  </summary>
                  <ForesightDrawPlays plays={evidence.drawPlays ?? []} />
                </details>
              )}
              <button
                type="button"
                data-action-id="foresight-expand"
                className="min-h-11 w-full rounded-lg border px-2 text-sm font-semibold disabled:opacity-60"
                disabled={disabled || expanded.busy || expanded.result?.status === "ready"
                  || expanded.result?.status === "unavailable"}
                onClick={expanded.run}
              >
                {expanded.busy ? "Checking more plays…" : "Check all placements with up to one new tile"}
              </button>
              {expanded.error && <p role="alert">{expanded.error}</p>}
              {expanded.result?.status === "unavailable" && (
                <p>No additional play found with up to one new tile.</p>
              )}
              {Boolean(expanded.result?.candidateGroups?.length) && (
                <details>
                  <summary className="min-h-11 cursor-pointer py-3">
                    Wider search · {expanded.result.status === "ready" ? "results" : "best so far"}
                  </summary>
                  {expanded.result.candidateGroups.map((group, i) => (
                    <ForesightCandidateGroupSummary
                      key={group.id} group={group} index={i}
                      open={openExpandedId === group.id}
                      onOpenChange={(next) => setOpenExpandedId(next ? group.id : null)}
                      onPreviewMove={onPreviewMove} previewDisabled={previewDisabled}
                      bestImmediateScore={result.bestImmediateScore}
                    />
                  ))}
                </details>
              )}
            </>
          )}
          {result?.progress && (
            <p className="text-xs text-muted-foreground">
              {result.progress.completedCurrentPlays} of{" "}
              {result.progress.totalCurrentPlays}
              {" current plays checked."}
            </p>
          )}
          {groups.length ? (
            <div className="space-y-2">
              {result.scope === "quick" && <p className="text-xs">{result.message}</p>}
              {result.scope !== "quick" && result.durationMs !== undefined && (
                <p className="text-xs text-muted-foreground">
                  {busy ? "Elapsed" : "Calculated in"}{" "}
                  {(result.durationMs / 1000).toFixed(1)}s{busy ? "" : "."}
                </p>
              )}
              {groups.map((group, index) => (
                <ForesightCandidateGroupSummary
                  key={group.id}
                  group={group}
                  bestImmediateScore={result.bestImmediateScore}
                  index={index}
                  open={
                    openCandidateId === undefined
                      ? index === 0
                      : openCandidateId === group.id
                  }
                  onOpenChange={(nextOpen) =>
                    setOpenCandidateId((current) => {
                      if (nextOpen) return group.id;
                      if (
                        current === group.id ||
                        (current === undefined && index === 0)
                      ) {
                        return null;
                      }
                      return current;
                    })
                  }
                  onPreviewMove={onPreviewMove}
                  previewDisabled={previewDisabled}
                />
              ))}
              {result.scope !== "quick" && result.message && (
                <p className="text-xs text-muted-foreground">
                  {result.message}
                </p>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground">
              {result?.message ??
                "Current move, leave, draw, and future-play evidence will appear here."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
