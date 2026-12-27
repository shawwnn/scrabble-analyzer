import { positionToRequest } from "@/lib/screenshot-scanner/browser";
import type { ScanPosition } from "@/lib/screenshot-scanner/scan";

/** Match the position state consumed by Manual Board's existing restore flow. */
export function screenshotManualTransfer(position: ScanPosition) {
  const { board, rack } = positionToRequest(position);
  return { board, rack: rack.join(""), source: "screenshot" as const };
}
