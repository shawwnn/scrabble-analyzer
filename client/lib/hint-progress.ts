import { maxHints } from "./hint-clues";

const slot = (scope: string) => `hint-progress:v1:${scope}`;

export function restoreHintProgress(scope: string, key: string, awaitingApproval?: string): number {
  try {
    const entry = JSON.parse(sessionStorage.getItem(slot(scope)) ?? "null");
    const count = entry?.unlocked;
    if (entry?.key === key && Number.isInteger(count) && count >= 0 && count <= maxHints) return count;
    if (entry && entry.key !== awaitingApproval) sessionStorage.removeItem(slot(scope));
  } catch {
    // Storage may be blocked or contain a damaged record.
  }
  return 0;
}

export function saveHintProgress(scope: string, key: string, unlocked: number) {
  try {
    if (!unlocked) return sessionStorage.removeItem(slot(scope));
    sessionStorage.setItem(slot(scope), JSON.stringify({ key, unlocked }));
  } catch {
    // Keep the in-memory session usable when browser storage is unavailable.
  }
}
