import { RequestHandler } from "express";
import { z } from "zod";
import type {
  ForesightRequest,
  ForesightStreamEvent,
} from "@shared/foresight";
import { DICTIONARY_NAMES } from "../../shared/api.js";
import { DictionaryUnavailableError, loadDictionary } from "../lib/dictionary.js";
import { searchForesightScenariosProgressively } from "../lib/foresight-search.js";

function sendEvent(
  res: Parameters<RequestHandler>[1],
  event: ForesightStreamEvent,
): void {
  res.write(`${JSON.stringify(event)}\n`);
}

const tile = z.object({
  row: z.number().int().min(0).max(14),
  col: z.number().int().min(0).max(14),
  letter: z.string().regex(/^[A-Za-z]$/),
  blank: z.boolean().optional(),
});
const move = z.object({
  tiles: z.array(tile),
  leftoverRack: z.array(z.string().regex(/^[A-Za-z?]$/)).max(7),
}).passthrough();
const requestSchema = z.object({
  board: z.array(tile),
  rack: z.array(z.string().regex(/^[A-Za-z?]$/)).min(1).max(7),
  dictionary: z.enum(DICTIONARY_NAMES),
  candidates: z.array(move).min(1).max(100),
  bag: z.array(z.string().regex(/^[A-Za-z?]$/)).max(100),
  maxDrawTiles: z.number().int().min(1).max(7).default(7),
  interveningResponse: move.optional(),
});

export const handleForesight: RequestHandler = async (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid Foresight request." });
    return;
  }
  let streamed = false;
  try {
    const input = parsed.data as unknown as ForesightRequest;
    const startedAt = Date.now();
    const dictionary = loadDictionary(input.dictionary);
    const totalCurrentPlays = Math.min(
      5,
      new Set(input.candidates.map((candidate) => candidate.word)).size,
    );
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.flushHeaders();
    streamed = true;
    sendEvent(res, {
      type: "progress",
      response: {
        status: "partial",
        scenarios: [],
        candidateGroups: [],
        progress: { completedCurrentPlays: 0, totalCurrentPlays },
        durationMs: 0,
        message: "Searching future plays for analyzed current plays.",
      },
    });
    const result = await searchForesightScenariosProgressively(
      input,
      dictionary,
      (response) => sendEvent(res, { type: "progress", response }),
    );
    sendEvent(res, {
      type: "complete",
      response: { ...result, durationMs: Date.now() - startedAt },
    });
    res.end();
  } catch (error) {
    if (streamed) {
      sendEvent(res, { type: "error", message: "Foresight calculation failed." });
      res.end();
      return;
    }
    if (error instanceof DictionaryUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: "Foresight calculation failed." });
  }
};
