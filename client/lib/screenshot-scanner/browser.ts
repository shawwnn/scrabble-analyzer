import type { BoardTileInput } from "@shared/api";
import { decodeScreenshot } from "./geometry";
import type { ScanPosition } from "./scan";
import type { HybridScanResult } from "./scan-hybrid";

export type BrowserScanResult = HybridScanResult & {
  diagnostics: {
    width: number;
    height: number;
    decodeMs: number;
    workerRoundTripMs: number;
    totalMs: number;
  };
};

// The historical comparisons do not establish independent release accuracy.
export const SCANNER_RELEASE_VALIDATED = false;

export async function scanScreenshot(file: File, signal: AbortSignal): Promise<BrowserScanResult> {
  const started = performance.now();
  const pixels = await decodeScreenshot(file);
  const decoded = performance.now();
  const { width, height } = pixels;
  if (signal.aborted) throw new DOMException("Scan cancelled.", "AbortError");
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./scan-worker.ts", import.meta.url), { type: "module" });
    const finish = () => {
      worker.terminate();
      signal.removeEventListener("abort", abort);
    };
    const abort = () => {
      finish();
      reject(new DOMException("Scan cancelled.", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });
    worker.onmessage = (event: MessageEvent<{ result?: HybridScanResult; error?: string }>) => {
      finish();
      const finished = performance.now();
      if (event.data.result) resolve({
        ...event.data.result,
        diagnostics: {
          width, height,
          decodeMs: decoded - started,
          workerRoundTripMs: finished - decoded,
          totalMs: finished - started,
        },
      });
      else reject(new Error(event.data.error ?? "Screenshot could not be read."));
    };
    worker.onerror = () => {
      finish();
      reject(new Error("The browser could not run the screenshot scanner."));
    };
    worker.postMessage(pixels, [pixels.data.buffer]);
  });
}

export function positionToRequest(position: ScanPosition): { board: BoardTileInput[]; rack: string[] } {
  if (!/^[A-Z?]{1,7}$/.test(position.rack)) throw new Error("Enter 1–7 rack tiles using A–Z or ?.");
  const board = Object.entries(position.board).map(([coordinate, letter]) => {
    const match = /^([A-O])(1[0-5]|[1-9])$/.exec(coordinate);
    if (!match || !/^[A-Z]$/.test(letter)) throw new Error(`Check the tile at ${coordinate}.`);
    const blank = coordinate in position.wildcards;
    if (blank && position.wildcards[coordinate] !== letter) throw new Error(`Check the wildcard at ${coordinate}.`);
    return { row: Number(match[2]) - 1, col: match[1].charCodeAt(0) - 65, letter, ...(blank ? { blank: true } : {}) };
  });
  if (Object.keys(position.wildcards).some((key) => !(key in position.board))) throw new Error("A wildcard needs a board letter.");
  return { board, rack: [...position.rack] };
}
