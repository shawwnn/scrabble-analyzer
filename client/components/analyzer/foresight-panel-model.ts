export type ForesightPanelStage =
  | "idle"
  | "queued"
  | "processing"
  | "completed"
  | "failed";

export type DefensiveForesightTriggerProps = {
  open: boolean;
  stage: ForesightPanelStage;
  onRun: () => void;
  onToggle: () => void;
  disabled?: boolean;
  blockedMessage?: string;
  showTrigger?: boolean;
  showHeading?: boolean;
};

export const foresightStageCopy: Record<ForesightPanelStage, string> = {
  idle: "Plan the current turn around a stronger next opportunity.",
  queued: "Queued behind the current analysis…",
  processing: "Analyzing future opportunities…",
  completed: "Foresight results are available.",
  failed: "Foresight failed. Try again.",
};

export function isForesightBusy(stage: ForesightPanelStage): boolean {
  return stage === "queued" || stage === "processing";
}
