import type { ScanPosition } from "@/lib/screenshot-scanner/scan";
import { positionToRequest } from "@/lib/screenshot-scanner/browser";

/** Rack edits can shift slots, so old indexed suggestions are no longer safe. */
export function screenshotRackEditFlags(flags: readonly string[]): string[] {
  return [...flags.filter(flag => !flag.startsWith("rack-")), "rack-review"];
}

/** Counts checks on detected tiles only. They cannot establish image accuracy. */
export function screenshotReviewChecks(position: ScanPosition, flags: readonly string[]) {
  const flagged = new Set(flags);
  const coordinates = Object.keys(position.board);
  const boardPassed = coordinates.filter(coordinate =>
    /^[A-O](?:[1-9]|1[0-5])$/.test(coordinate) &&
    /^[A-Z]$/.test(position.board[coordinate]) &&
    (!Object.prototype.hasOwnProperty.call(position.wildcards, coordinate) || position.wildcards[coordinate] === position.board[coordinate]) &&
    !flagged.has(coordinate)
  ).length;
  const rackPassed = [...position.rack].filter((letter, index) =>
    /^[A-Z?]$/.test(letter) && !flagged.has(`rack-${index + 1}`)
  ).length;
  let valid = true;
  try { positionToRequest(position); } catch { valid = false; }
  return {
    boardPassed, boardTotal: coordinates.length,
    rackPassed, rackTotal: position.rack.length,
    complete: valid && flags.length === 0 && boardPassed === coordinates.length && rackPassed === position.rack.length,
  };
}
