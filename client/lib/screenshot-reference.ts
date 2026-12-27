import { authenticatedRequest } from "@/lib/authenticated-fetch";
import type { ScanPosition } from "@/lib/screenshot-scanner/scan";
import { referenceId } from "@shared/reference-rules";

export function screenshotReferenceData(position: ScanPosition, title: string) {
  const occupied_tiles = Object.fromEntries(Object.entries(position.board).map(([coordinate, letter]) => [
    coordinate, position.wildcards[coordinate] ? { letter, blank: true } : letter,
  ]));
  return { title: title.trim() || position.rack, occupied_tiles, rack: [...position.rack] };
}

export function screenshotReferenceId(title: string, uniquePart: string) {
  return `${referenceId(title).slice(0, 60)}-${uniquePart}`;
}

export function newScreenshotReferenceId(title: string) {
  const uniquePart = Array.from(crypto.getRandomValues(new Uint32Array(4)),
    part => part.toString(16).padStart(8, "0")).join("");
  return screenshotReferenceId(title, uniquePart);
}

type ReferenceData = ReturnType<typeof screenshotReferenceData>;

function sameReference(value: unknown, expected: ReferenceData): boolean {
  if (!value || typeof value !== "object") return false;
  const actual = value as Record<string, unknown>;
  if (actual.title !== expected.title || !Array.isArray(actual.rack) ||
      actual.rack.join("") !== expected.rack.join("") || !actual.occupied_tiles ||
      typeof actual.occupied_tiles !== "object" || Array.isArray(actual.occupied_tiles)) return false;
  const tiles = actual.occupied_tiles as Record<string, unknown>;
  if (Object.keys(tiles).length !== Object.keys(expected.occupied_tiles).length) return false;
  return Object.entries(expected.occupied_tiles).every(([coordinate, expectedTile]) => {
    const actualTile = tiles[coordinate];
    const letter = typeof actualTile === "string" ? actualTile :
      actualTile && typeof actualTile === "object" ? (actualTile as { letter?: unknown }).letter : null;
    const blank = Boolean(actualTile && typeof actualTile === "object" && (actualTile as { blank?: boolean }).blank);
    return letter === (typeof expectedTile === "string" ? expectedTile : expectedTile.letter) &&
      blank === (typeof expectedTile !== "string");
  });
}

/** Reuse the same ID on retry so a lost response cannot create a second reference. */
export async function saveScreenshotReference(id: string, data: ReferenceData,
  request = authenticatedRequest, read = fetch): Promise<void> {
  const response = await request("/api/fixtures", {
    method: "POST", body: JSON.stringify({ id, ...data }),
  });
  if (response.status === 409) {
    const existing = await read(`/api/fixtures/${encodeURIComponent(id)}`);
    if (!existing.ok) throw new Error("The save could not be confirmed. Retry to check the same reference.");
    const body = await existing.json().catch(() => null) as { fixture?: unknown } | null;
    if (!body?.fixture) throw new Error("The save could not be confirmed. Retry to check the same reference.");
    if (sameReference(body.fixture, data)) return;
    throw new Error("A reference with this ID already exists. Change the reference name and try again.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error ?? "The reference could not be saved. Please try again.");
  }
  const body = await response.json() as { name?: string };
  if (body.name !== id) throw new Error("The save could not be confirmed. Retry to check the same reference.");
}
