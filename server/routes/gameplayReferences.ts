import { checkContinuity } from "../../shared/reference-continuity.js";
import { validateReferenceNotes } from "../../shared/reference-notes.js";
import type { RequestHandler } from "express";
import {
  createReferenceDocument, deleteReferenceDocument, getReferenceDocument, listReferenceDocuments,
  saveDraftIfCurrent,
} from "../lib/reference-store.js";

export const handleGameplayReferences: RequestHandler = async (_req, res) => {
  try {
    const documents = await listReferenceDocuments("gameplay");
    const games = documents.map(({ id, data }) => ({
      gameId: typeof data.gameId === "string" ? data.gameId : id,
      title: typeof data.title === "string" ? data.title : id,
      status: typeof data.status === "string" ? data.status : "draft",
      turnCount: Array.isArray(data.turns) ? data.turns.length : 0,
      canDelete: data.origin === "site",
    }));
    res.json({ games });
  } catch {
    res.status(500).json({ error: "Gameplay references are unavailable." });
  }
};

export const handleGameplayReference: RequestHandler = async (req, res) => {
  const gameId = String(req.params.gameId ?? "");
  if (!/^full-game-[0-9]{3}$/.test(gameId)) {
    res.status(400).json({ error: "Invalid gameplay reference." });
    return;
  }

  try {
    const data = await getReferenceDocument("gameplay", gameId);
    if (!data) {
      res.status(404).json({ error: "Gameplay reference not found." });
      return;
    }
    res.json(data);
  } catch {
    res.status(404).json({ error: "Gameplay reference not found." });
  }
};

export const updateGameplayTurn: RequestHandler = async (req, res) => {
  const gameId = String(req.params.gameId ?? "");
  const turnNumber = Number(req.params.turnNumber);
  const body = req.body as { boardAfter?: unknown };
  if (!/^full-game-[0-9]{3}$/.test(gameId) || !Number.isInteger(turnNumber) || turnNumber < 1) {
    res.status(400).json({ error: "Invalid gameplay turn." });
    return;
  }
  if (!body?.boardAfter || typeof body.boardAfter !== "object" || Array.isArray(body.boardAfter)) {
    res.status(400).json({ error: "Turn corrections require boardAfter coordinates." });
    return;
  }

  try {
    const data = await getReferenceDocument("gameplay", gameId) as {
      turns?: Array<Record<string, unknown>>; revision?: number;
    } | null;
    if (!data) {
      res.status(404).json({ error: "Gameplay reference not found or could not be saved." });
      return;
    }
    const turn = data.turns?.find((item) => item.turn === turnNumber);
    if (!turn) {
      res.status(404).json({ error: "Gameplay turn not found." });
      return;
    }
    if (!turn.played || typeof (turn.played as Record<string, unknown>).word !== "string" ||
        !turn.boardBefore || !Object.keys(body.boardAfter).length) {
      res.status(422).json({ error: "A played move and complete board are needed for verification." });
      return;
    }
    const candidate = { ...turn, boardAfter: body.boardAfter };
    const turns = data.turns?.map((item) => item.turn === turnNumber ? candidate : item) ?? [];
    if (checkContinuity(turns as Parameters<typeof checkContinuity>[0]).some((issue) => issue.turn === turnNumber)) {
      res.status(422).json({ error: "Turn continuity must be checked before verification." });
      return;
    }
    turn.boardAfter = body.boardAfter;
    turn.reviewStatus = "verified";
    const saved = await saveDraftIfCurrent("gameplay", gameId, data, Number(data.revision ?? 0));
    if (!saved) {
      res.status(409).json({ error: "Game changed elsewhere. Reload before verifying." });
      return;
    }
    res.json(saved);
  } catch {
    res.status(404).json({ error: "Gameplay reference not found or could not be saved." });
  }
};

export const createGameplayReference: RequestHandler = async (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  const id = body?.gameId;
  if (typeof id !== "string" || !/^full-game-[0-9]{3}$/.test(id) ||
      typeof body?.title !== "string" || !Array.isArray(body.turns)) {
    res.status(400).json({ error: "Invalid game ID, title, or turns." });
    return;
  }
  const noteError = body.turns.map((turn: Record<string, unknown>) =>
    validateReferenceNotes(turn, { allowIncompletePlayType: true })).find(Boolean);
  if (noteError) {
    res.status(422).json({ error: noteError });
    return;
  }
  try {
    if (!await createReferenceDocument("gameplay", id, { ...body, status: "draft", revision: 1 })) {
      res.status(409).json({ error: "Game ID already exists." });
      return;
    }
    res.status(201).json({ ...body, status: "draft", revision: 1 });
  } catch {
    res.status(500).json({ error: "Could not create game reference." });
  }
};

export const updateGameplayReference: RequestHandler = async (req, res) => {
  const id = String(req.params.gameId ?? "");
  const body = req.body as Record<string, unknown> | undefined;
  if (!/^full-game-[0-9]{3}$/.test(id) || body?.gameId !== id ||
      typeof body.title !== "string" || !Array.isArray(body.turns) ||
      body.turns.some((turn, index) => !turn || typeof turn !== "object" || turn.turn !== index + 1)) {
    res.status(400).json({ error: "Invalid game draft." });
    return;
  }
  const noteError = body.turns.map((turn: Record<string, unknown>) =>
    validateReferenceNotes(turn, { allowIncompletePlayType: true })).find(Boolean);
  if (noteError) {
    res.status(422).json({ error: noteError });
    return;
  }
  if (!Number.isInteger(body.revision) || Number(body.revision) < 0) {
    res.status(400).json({ error: "Draft revision is required." });
    return;
  }
  try {
    if (!await getReferenceDocument("gameplay", id)) {
      res.status(404).json({ error: "Game reference not found." });
      return;
    }
    const saved = await saveDraftIfCurrent("gameplay", id, body, Number(body.revision));
    if (!saved) {
      res.status(409).json({ error: "This game changed elsewhere. Reload before saving." });
      return;
    }
    res.json(saved);
  } catch {
    res.status(500).json({ error: "Could not save game reference." });
  }
};

export const deleteGameplayReference: RequestHandler = async (req, res) => {
  const id = String(req.params.gameId ?? "");
  if (!/^full-game-[0-9]{3}$/.test(id)) {
    res.status(400).json({ error: "Invalid gameplay reference." });
    return;
  }
  try {
    const result = await deleteReferenceDocument("gameplay", id);
    if (result === "missing") {
      res.status(404).json({ error: "Game reference not found." });
      return;
    }
    if (result === "protected") {
      res.status(409).json({ error: "Git-backed game references cannot be deleted." });
      return;
    }
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Could not delete game reference." });
  }
};
