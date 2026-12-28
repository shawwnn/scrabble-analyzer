import type { ScanPosition } from "@/lib/screenshot-scanner/scan";
import { positionToRequest } from "@/lib/screenshot-scanner/browser";
import { standardTileDistribution } from "@shared/tiles";

/** Editing rack text can shift the positions of the original suggestions. */
export function screenshotRackEditFlags(flags: readonly string[]): string[] {
  return [...flags.filter(flag => !flag.startsWith("rack-")), "rack-review"];
}

/** The unseen tiles may remain in the bag or on the opponent's rack. */
export function screenshotTileInventory(position: ScanPosition) {
  const counts: Record<string, number> = {};
  const add = (tile: string) => { counts[tile] = (counts[tile] ?? 0) + 1; };
  for (const [coordinate, letter] of Object.entries(position.board)) {
    add(position.wildcards[coordinate] ? "?" : letter);
  }
  for (const letter of position.rack) add(letter);
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const excess = Object.entries(counts)
    .filter(([letter, count]) => count > (standardTileDistribution[letter] ?? 0))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([letter, count]) => ({ letter, count, maximum: standardTileDistribution[letter] ?? 0 }));
  return { total, excess, valid: total <= 100 && excess.length === 0 };
}

/** Include both scanner warnings and tiles that exceed the physical set. */
export function screenshotReviewLocations(position: ScanPosition, flags: readonly string[]): string[] {
  const excess = new Set(screenshotTileInventory(position).excess.map(item => item.letter));
  const locations = [...flags];
  for (const [coordinate, letter] of Object.entries(position.board)) {
    if (excess.has(position.wildcards[coordinate] ? "?" : letter)) locations.push(coordinate);
  }
  [...position.rack].forEach((letter, index) => {
    if (excess.has(letter)) locations.push(`rack-${index + 1}`);
  });
  return [...new Set(locations)];
}

export function nextScreenshotReviewLocation(locations: readonly string[], current: string | null): string | null {
  if (!locations.length) return null;
  const index = current === null ? -1 : locations.indexOf(current);
  return locations[(index + 1) % locations.length];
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
