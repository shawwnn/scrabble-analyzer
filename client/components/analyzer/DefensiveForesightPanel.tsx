import { LoaderCircle } from "lucide-react";
import { useForesightPaint } from "@/hooks/useForesightPaint";
import { useEffect, useState } from "react";
import type { DefensiveForesightResponse } from "@shared/foresight-defensive-contract";
import {
  foresightStageCopy,
  isForesightBusy,
  type ForesightPanelStage,
} from "./foresight-panel-model";
import DefensiveForesightTrigger from "./DefensiveForesightTrigger";
import DefensiveForesightCandidateGroupSummary from "./DefensiveForesightCandidateGroupSummary";
import DefensiveForesightResultMeta from "./DefensiveForesightResultMeta";

type Props = {
  open: boolean;
  result: DefensiveForesightResponse | null;
  stage: ForesightPanelStage;
  errorMessage?: string;
  onRun: () => void;
  onToggle: () => void;
  disabled?: boolean;
  blockedMessage?: string;
  showTrigger?: boolean;
  showHeading?: boolean;
};

export default function DefensiveForesightPanel({
  open,
  result,
  stage,
  errorMessage,
  onRun,
  onToggle,
  disabled = false,
  blockedMessage,
  showTrigger = true,
  showHeading = true,
}: Props) {
  const groups =
    result?.candidateGroups ??
    (result
      ? [
          {
            id: "defensive-position",
            currentMove: result.recommendedMove ?? null,
            warnings: result.warnings,
          },
        ]
      : []);
  useForesightPaint("defensive", open && !!result && result.status !== "unavailable");
  const [openCandidateId, setOpenCandidateId] = useState<
    string | null | undefined
  >(undefined);

  useEffect(() => {
    setOpenCandidateId(undefined);
  }, [result]);

  return (
    <section
      className="mt-3 rounded-xl border border-amber-500/40 bg-card p-3"
      aria-live="polite"
    >
      <DefensiveForesightTrigger
        open={open}
        stage={stage}
        onRun={onRun}
        onToggle={onToggle}
        disabled={disabled}
        blockedMessage={blockedMessage}
        showTrigger={showTrigger}
        showHeading={showHeading}
      />
      {open ? (
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex items-center gap-2">
            {isForesightBusy(stage) && (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-label="Searching" />
            )}
            <p className="font-semibold text-foreground">{foresightStageCopy[stage]}</p>
          </div>
          {errorMessage && (
            <p role="alert" className="text-xs text-destructive">
              {errorMessage}
            </p>
          )}
          {result && <DefensiveForesightResultMeta result={result} />}
        </div>
      ) : null}
      {open && groups.length ? (
        <div className="mt-2 space-y-2">
          {groups.map((group, index) => (
            <DefensiveForesightCandidateGroupSummary
              key={group.id}
              group={group}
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
            />
          ))}
        </div>
      ) : open ? (
        <p className="text-sm text-muted-foreground">
          {result?.message ?? "No defensive result yet."}
        </p>
      ) : null}
    </section>
  );
}
