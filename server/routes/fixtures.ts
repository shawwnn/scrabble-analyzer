import { parseCoordinate } from "../../shared/coordinates.js";
import { validateReferenceNotes } from "../../shared/reference-notes.js";
import type { RequestHandler } from "express";
import {
  createReferenceDocument, getReferenceDocument, listReferenceDocuments, saveDraftIfCurrent,
} from "../lib/reference-store.js";

export const handleFixtures: RequestHandler = async (req, res) => {
  try {
    const status = String(req.query.status ?? "all");
    if (!["all", "reviewed", "not-reviewed"].includes(status)) {
      res.status(400).json({ error: "Invalid fixture status filter." });
      return;
    }
    const documents = await listReferenceDocuments("fixture");
    const filtered = documents.map(({ id, data }) => ({ name: id, reviewed: data.reviewed === true,
      title: typeof data.title === "string" ? data.title.trim() : "" }))
      .filter(({ reviewed }) => status === "all" || (status === "reviewed" ? reviewed : !reviewed));
    const sorted = filtered.sort((a, b) => a.name.localeCompare(b.name));
    res.json({ fixtures: sorted.map(({ name }) => name), reviewed: Object.fromEntries(sorted.map(({ name, reviewed }) => [name, reviewed])),
      titles: Object.fromEntries(sorted.filter(({ title }) => title).map(({ name, title }) => [name, title])) });
  } catch {
    res.status(500).json({ error: "Fixtures are unavailable." });
  }
};

export const handleFixture: RequestHandler = async (req, res) => {
  const name = String(req.params.name ?? "");
  if (!/^[a-z0-9-]+$/.test(name)) {
    res.status(400).json({ error: "Invalid fixture name." });
    return;
  }

  try {
    const fixture = await getReferenceDocument("fixture", name);
    if (!fixture) {
      res.status(404).json({ error: "Fixture not found." });
      return;
    }
    res.json({ name, fixture });
  } catch {
    res.status(404).json({ error: "Fixture not found." });
  }
};

export const updateFixture: RequestHandler = async (req, res) => {
  const name = String(req.params.name ?? "");
  if (!/^[a-z0-9-]+$/.test(name)) {
    res.status(400).json({ error: "Invalid fixture name." });
    return;
  }

  const body = req.body as { occupied_tiles?: unknown; rack?: unknown; reviewed?: unknown };
  if (!body || typeof body.occupied_tiles !== "object" || Array.isArray(body.occupied_tiles) || !Array.isArray(body.rack)) {
    res.status(400).json({ error: "Fixture updates require occupied_tiles and rack." });
    return;
  }
  const noteError = validateReferenceNotes(req.body as Record<string, unknown>);
  if (noteError) {
    res.status(422).json({ error: noteError });
    return;
  }

  try {
    const fixture = await getReferenceDocument("fixture", name);
    if (!fixture) {
      res.status(404).json({ error: "Fixture not found or could not be saved." });
      return;
    }
    fixture.occupied_tiles = body.occupied_tiles;
    fixture.rack = body.rack;
    for (const field of ["reason", "foresight_note", "play_type"] as const) {
      if (field in req.body) fixture[field] = req.body[field];
    }
    if (typeof body.reviewed === "boolean") fixture.reviewed = body.reviewed;
    const saved = await saveDraftIfCurrent("fixture", name, fixture, Number(fixture.revision ?? 0));
    if (!saved) {
      res.status(409).json({ error: "Reference changed elsewhere. Reload before reviewing." });
      return;
    }
    res.json({ name, fixture: saved });
  } catch {
    res.status(404).json({ error: "Fixture not found or could not be saved." });
  }
};

export const createFixture: RequestHandler = async (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  const id = body?.id;
  const board = body?.occupied_tiles;
  const rack = body?.rack;
  if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id) ||
      !board || typeof board !== "object" || Array.isArray(board) ||
      !Array.isArray(rack) || rack.length > 7 ||
      rack.some((tile) => typeof tile !== "string" || !/^[A-Z?]$/.test(tile)) ||
      Object.entries(board).some(([coord, tile]) => {
        const letter = typeof tile === "string" ? tile :
          tile && typeof tile === "object" && "letter" in tile ? tile.letter : null;
        return !parseCoordinate(coord) || typeof letter !== "string" || !/^[A-Z]$/.test(letter);
      })) {
    res.status(400).json({ error: "Invalid reference ID, board, or rack." });
    return;
  }
  const noteError = validateReferenceNotes(body);
  if (noteError) {
    res.status(422).json({ error: noteError });
    return;
  }
  try {
    const fixture: Record<string, unknown> = { ...body, reviewed: false, revision: 1 };
    delete fixture.id;
    if (!await createReferenceDocument("fixture", id, fixture)) {
      res.status(409).json({ error: "Reference ID already exists." });
      return;
    }
    res.status(201).json({ name: id, fixture });
  } catch {
    res.status(500).json({ error: "Could not create reference." });
  }
};

export const saveFixtureDraft: RequestHandler = async (req, res) => {
  const name = String(req.params.name ?? "");
  const body = req.body as Record<string, unknown> | undefined;
  if (!/^[a-z0-9-]+$/.test(name) || !body || !body.occupied_tiles ||
      typeof body.occupied_tiles !== "object" || Array.isArray(body.occupied_tiles) ||
      !Array.isArray(body.rack) || body.rack.length > 7 ||
      body.rack.some((tile) => typeof tile !== "string" || !/^[A-Z?]$/.test(tile)) ||
      Object.entries(body.occupied_tiles).some(([coordinate, tile]) => {
        const letter = typeof tile === "string" ? tile :
          tile && typeof tile === "object" && "letter" in tile ? tile.letter : null;
        return !parseCoordinate(coordinate) || typeof letter !== "string" || !/^[A-Z]$/.test(letter);
      })) {
    res.status(400).json({ error: "Invalid draft board or rack." });
    return;
  }
  const noteError = validateReferenceNotes(body);
  if (noteError) {
    res.status(422).json({ error: noteError });
    return;
  }
  if (!Number.isInteger(body.revision) || Number(body.revision) < 0) {
    res.status(400).json({ error: "Draft revision is required." });
    return;
  }
  try {
    const previous = await getReferenceDocument("fixture", name);
    if (!previous) {
      res.status(404).json({ error: "Reference not found." });
      return;
    }
    if (previous.reviewed === true && body.reopen !== true) {
      res.status(409).json({ error: "Reviewed references require an explicit review transition." });
      return;
    }
    const draft: Record<string, unknown> = { ...previous, ...body, reviewed: false };
    delete draft.reopen;
    const saved = await saveDraftIfCurrent("fixture", name, draft, Number(body.revision));
    if (!saved) {
      res.status(409).json({ error: "This reference changed elsewhere. Reload before saving." });
      return;
    }
    res.json({ name, fixture: saved });
  } catch {
    res.status(500).json({ error: "Could not save draft." });
  }
};
