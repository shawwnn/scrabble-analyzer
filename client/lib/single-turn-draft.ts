import { parseCoordinate } from "@shared/coordinates";

export type SingleTurnDraft = {
  id: string;
  title: string;
  occupiedTiles: Record<string, string | { letter: string; blank?: boolean }>;
  rack: string[];
  source: Record<string, unknown>;
};

export function singleTurnDraftFromFixture(id: string, fixture: Record<string, unknown>): SingleTurnDraft {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error("Invalid reference ID.");
  const occupied = fixture.occupied_tiles;
  const rack = fixture.rack;
  if (!occupied || typeof occupied !== "object" || Array.isArray(occupied)) {
    throw new Error("A reference needs an occupied_tiles map.");
  }
  if (!Array.isArray(rack) || rack.length > 7 ||
      rack.some((tile) => typeof tile !== "string" || !/^[A-Z?]$/.test(tile))) {
    throw new Error("A reference needs a rack of up to seven tiles.");
  }
  const occupiedTiles: SingleTurnDraft["occupiedTiles"] = {};
  for (const [coordinate, letter] of Object.entries(occupied)) {
    const value = typeof letter === "string" ? letter :
      letter && typeof letter === "object" && "letter" in letter ? letter.letter : null;
    if (!parseCoordinate(coordinate) || typeof value !== "string" || !/^[A-Z]$/.test(value)) {
      throw new Error(`Invalid board tile at ${coordinate}.`);
    }
    occupiedTiles[coordinate] = structuredClone(letter) as SingleTurnDraft["occupiedTiles"][string];
  }
  return {
    id,
    title: typeof fixture.title === "string" ? fixture.title : id,
    occupiedTiles,
    rack: [...rack],
    source: structuredClone(fixture),
  };
}
