import type { RequestHandler } from "express";
import { z } from "zod";
import { DICTIONARY_NAMES, type BoardTileInput } from "../../shared/api.js";
import { buildGrid } from "../lib/board.js";
import {
  DictionaryUnavailableError,
  loadDictionary,
} from "../lib/dictionary.js";
import { detectBingoHooks } from "../lib/hook-detector.js";
import type { HookDetectorResponse } from "../../shared/hook-detector.js";

const requestSchema = z.object({
  board: z
    .array(
      z.object({
        row: z.number().int().min(0).max(14),
        col: z.number().int().min(0).max(14),
        letter: z.string().regex(/^[A-Za-z]$/),
        blank: z.boolean().optional(),
      }),
    )
    .max(225),
  dictionary: z.enum(DICTIONARY_NAMES).default("CSW2024"),
});

export const handleHookDetector: RequestHandler = (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid hook detector position." });
    return;
  }
  const { board, dictionary } = parsed.data;
  const { grid, issues } = buildGrid(board as BoardTileInput[]);
  if (issues.length) {
    res.status(400).json({ error: issues.join(" ") });
    return;
  }
  try {
    const response: HookDetectorResponse = {
      dictionary,
      lines: detectBingoHooks(grid, loadDictionary(dictionary)),
    };
    res.json(response);
  } catch (error) {
    if (error instanceof DictionaryUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }
    console.error("Hook detector failed", error);
    res.status(500).json({ error: "Hook detector failed. Please retry." });
  }
};
