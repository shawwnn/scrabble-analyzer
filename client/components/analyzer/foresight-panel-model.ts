export type ForesightPanelStage =
  | "idle"
  | "preparing"
  | "thinking"
  | "ready"
  | "unavailable"
  | "error";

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
  preparing: "Preparing the shared Analyze result…",
  thinking: "Thinking through future opportunities…",
  ready: "Foresight result ready.",
  unavailable: "No supported continuation was found in this search.",
  error: "Foresight could not complete. Try again.",
};

export function isForesightBusy(stage: ForesightPanelStage): boolean {
  return stage === "preparing" || stage === "thinking";
}
