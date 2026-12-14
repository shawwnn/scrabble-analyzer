import { RequestHandler } from "express";
import { z } from "zod";
import type { ForesightRequest } from "@shared/foresight";
import { DICTIONARY_NAMES } from "../../shared/api.js";
import { DictionaryUnavailableError, loadDictionary } from "../lib/dictionary.js";
import { searchForesightScenarios } from "../lib/foresight-search.js";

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

export const handleForesight: RequestHandler = (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid Foresight request." });
    return;
  }
  try {
    const input = parsed.data as unknown as ForesightRequest;
    const startedAt = Date.now();
    const result = searchForesightScenarios(input, loadDictionary(input.dictionary));
    res.json({ ...result, durationMs: Date.now() - startedAt });
  } catch (error) {
    if (error instanceof DictionaryUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: "Foresight calculation failed." });
  }
};
