import { RequestHandler } from "express";
import { z } from "zod";
import type {
  ForesightRequest,
  ForesightResponse,
  ForesightStreamEvent,
} from "@shared/foresight";
import { DICTIONARY_NAMES } from "../../shared/api.js";
import {
  DictionaryUnavailableError,
  loadDictionary,
} from "../lib/dictionary.js";
import { searchForesightScenariosProgressively } from "../lib/foresight-search.js";

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHED_RESULTS = 8;
const responseCache = new Map<
  string,
  { expiresAt: number; response: ForesightResponse }
>();

function cachedResponse(key: string): ForesightResponse | undefined {
  const entry = responseCache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    responseCache.delete(key);
    return undefined;
  }
  return entry.response;
}

function rememberResponse(key: string, response: ForesightResponse): void {
  responseCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, response });
  if (responseCache.size > MAX_CACHED_RESULTS) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
}

function sendEvent(
  res: Parameters<RequestHandler>[1],
  event: ForesightStreamEvent,
): void {
  if (event.type === "progress" && res.writableNeedDrain) return;
  const compact = event.type === "progress" && event.response.candidateGroups?.length
    ? { ...event, response: { ...event.response, scenarios: [] } }
    : event;
  res.write(`${JSON.stringify(compact)}\n`);
}

const tile = z.object({
  row: z.number().int().min(0).max(14),
  col: z.number().int().min(0).max(14),
  letter: z.string().regex(/^[A-Za-z]$/),
  blank: z.boolean().optional(),
});
const move = z
  .object({
    tiles: z.array(tile),
    leftoverRack: z.array(z.string().regex(/^[A-Za-z?]$/)).max(7),
  })
  .passthrough();
const requestSchema = z.object({
  board: z.array(tile),
  rack: z
    .array(z.string().regex(/^[A-Za-z?]$/))
    .min(1)
    .max(7),
  dictionary: z.enum(DICTIONARY_NAMES),
  allowInvalidBoardWords: z.boolean().default(false),
  scope: z.enum(["quick", "expanded", "selected"]).optional(),
  candidates: z.array(move).max(100).default([]),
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
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  let streamed = false;
  try {
    const input = parsed.data as unknown as ForesightRequest;
    const startedAt = Date.now();
    const key = JSON.stringify({
      scope: input.scope,
      allowInvalidBoardWords: input.allowInvalidBoardWords,
      shortlist: input.scope === "quick" ? input.candidates : input.candidates?.slice(0, 1),
      board: [...input.board].sort(
        (left, right) => left.row - right.row || left.col - right.col,
      ),
      rack: [...input.rack].sort(),
      dictionary: input.dictionary,
      bag: [...input.bag].sort(),
      maxDrawTiles: input.maxDrawTiles,
      interveningResponse: input.interveningResponse,
    });
    const cached = cachedResponse(key);
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.flushHeaders();
    streamed = true;
    if (cached) {
      sendEvent(res, {
        type: "complete",
        response: { ...cached, cacheHit: true },
      });
      res.end();
      return;
    }
    sendEvent(res, {
      type: "progress",
      response: {
        status: "partial",
        scenarios: [],
        candidateGroups: [],
        durationMs: 0,
        message:
          input.scope === "quick" ? "Checking tiles you keep…" : "Checking legal placements…",
      },
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    if (controller.signal.aborted) return;
    const loading = performance.now();
    const dictionary = loadDictionary(input.dictionary);
    const result = await searchForesightScenariosProgressively(
      input,
      dictionary,
      (response) => sendEvent(res, { type: "progress", response }),
      performance.now() - loading,
      controller.signal,
    );
    const complete = {
      ...result,
      durationMs: Date.now() - startedAt,
      cacheHit: false,
    };
    rememberResponse(key, complete);
    sendEvent(res, {
      type: "complete",
      response: complete,
    });
    res.end();
  } catch (error) {
    if (controller.signal.aborted) return;
    if (streamed) {
      sendEvent(res, {
        type: "error",
        message:
          error instanceof DictionaryUnavailableError
            ? error.message
            : "Foresight calculation failed.",
      });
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
