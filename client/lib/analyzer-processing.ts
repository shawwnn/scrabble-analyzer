export interface ProcessingStage {
  label: string;
  description: string;
}
export type StageStatus = "completed" | "active" | "pending";
export const PROCESSING_STAGES: ProcessingStage[] = [
  { label: "Decode screenshot", description: "Opening the screenshot on your device." },
  { label: "Locate board", description: "Finding the board and rack." },
  { label: "Read tiles", description: "Comparing letters and identifying blanks." },
  { label: "Prepare review", description: "Checking the extracted position." },
];
export const STAGE_DURATION_MS = 600;
export const TOTAL_PROCESSING_TIMEOUT_MS = 180_000;
export function getStageStatus(index: number, activeIndex: number): StageStatus {
  if (index < activeIndex) return "completed";
  if (index === activeIndex) return "active";
  return "pending";
}
