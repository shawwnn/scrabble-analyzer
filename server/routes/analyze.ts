import { RequestHandler } from "express";
import { performance } from "node:perf_hooks";
import { z } from "zod";
import type { AnalyzeErrorResponse, AnalyzeRequest, AnalyzeResponse, BoardTileInput, DictionaryAnalysis, ImageAnalyzeRequest, ImageAnalyzeErrorCode, PlacementAnalysisRequest, PlacementAnalysisResponse } from "@shared/api";
// Relative path: vite.config.ts loads the server before path aliases are available.
import { DICTIONARY_NAMES } from "../../shared/api.js";
import { analyzeBoard, compareMoves } from "../lib/analyze.js";
import { DictionaryUnavailableError, loadDictionary } from "../lib/dictionary.js";
import { RACK_SIZE } from "../lib/score.js";
import { rackHasExactSequence } from "../../shared/exact-sequence.js";
import { BOARD_SIZE } from "../../shared/coordinates.js";
import { tilePoints } from "../../shared/tiles.js";
import type { Dictionary } from "../lib/dictionary.js";

function rackSequenceExample(rack: string[], dictionaries: Dictionary[]): string | undefined {
  const letters = rack.map((letter) => letter.toUpperCase()).filter((letter) => /^[A-Z]$/.test(letter));
  let best = "";
  for (let first = 0; first < letters.length; first++) {
    for (let second = 0; second < letters.length; second++) {
      if (first === second) continue;
      const word = letters[first] + letters[second];
      if (!dictionaries.some((dictionary) => dictionary.isWord(word))) continue;
      const score = tilePoints[word[0]] + tilePoints[word[1]];
      if (!best || score > tilePoints[best[0]] + tilePoints[best[1]]) best = word;
    }
  }
  return best || undefined;
}

const boardLetter = z.string().regex(/^[A-Za-z]$/);
const rackLetter = z.string().regex(/^[A-Za-z?]$/);
const analysisFilter = z.object({
  contains: z.string().regex(/^[A-Za-z?]+$/).transform((value) => value.toUpperCase()).optional(),
  coordinate: z.string().regex(/^[A-Oa-o](1[0-5]|[1-9])$/).transform((value) => value.toUpperCase()).optional(),
  exclude: z.boolean().optional(),
  sequence: z.string().regex(/^[A-Za-z]+$/).transform((value) => value.toUpperCase()).optional(),
  extraBoardLetters: z.number().int().min(0).max(BOARD_SIZE - 1).optional(),
}).refine((value) => Boolean(value.contains || value.coordinate || value.sequence), "At least one filter is required.")
  .refine((value) => !value.sequence || (!value.contains && !value.coordinate && !value.exclude), "Exact sequence cannot be combined with other move filters.")
  .refine((value) => value.sequence || value.extraBoardLetters === undefined, "Extra board letters require an exact sequence.")
  .refine((value) => !value.coordinate || !value.contains || value.contains.length === 1, "A target square can only be combined with one letter.");

const analyzeRequest = z.object({
  board: z.array(
    z.object({
      row: z.number().int(),
      col: z.number().int(),
      letter: boardLetter,
      blank: z.boolean().optional(),
    }),
  ),
  rack: z.array(rackLetter).min(1).max(RACK_SIZE),
  dictionary: z.enum(DICTIONARY_NAMES).default("CSW2024"),
  dictionaries: z.array(z.enum(DICTIONARY_NAMES)).min(1).max(2).optional(),
  limitPerWordLength: z.number().int().min(1).max(1000).default(5),
  allowInvalidBoardWords: z.boolean().default(false),
  filter: analysisFilter.optional(),
  groupOffset: z.number().int().min(0).max(100_000).optional(),
  groupSort: z.object({
    mode: z.enum(["letters", "points", "alphabetical"]),
    direction: z.enum(["ascending", "descending"]),
  }).optional(),
});

const imageAnalyzeRequest = z.object({
  image: z.object({
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    data: z.string().min(1).max(14_000_000),
  }),
  dictionary: z.enum(DICTIONARY_NAMES).default("CSW2024"),
});

const placementAnalyzeRequest = analyzeRequest.pick({
  board: true,
  rack: true,
  dictionary: true,
  allowInvalidBoardWords: true,
}).extend({
  word: z.string().regex(/^[A-Za-z]+$/).min(2).transform((value) => value.toUpperCase()),
});

const ocrResponse = z.object({
  board: z.array(z.object({ row: z.number().int().min(0).max(14), col: z.number().int().min(0).max(14), letter: boardLetter.transform((value) => value.toUpperCase()), blank: z.boolean().optional() })),
  rack: z.array(rackLetter.transform((value) => value.toUpperCase())).max(RACK_SIZE),
});

class ImageAnalyzeFailure extends Error {
  constructor(
    readonly code: ImageAnalyzeErrorCode,
    readonly status: number,
    readonly reason: string,
  ) {
    super(reason);
  }
}

function logImageAnalyzeFailure(failure: ImageAnalyzeFailure): void {
  console.error(`[image-analyze] ${failure.code} status=${failure.status} reason=${failure.reason}`);
}

type TimingMap = Record<string, number>;

function sendTimedJson(res: Parameters<RequestHandler>[1], body: unknown, startedAt: number, timings: TimingMap): void {
  const serializationStarted = performance.now();
  const payload = JSON.stringify(body);
  timings.serialize = performance.now() - serializationStarted;
  timings.total = performance.now() - startedAt;
  res.setHeader("Server-Timing", Object.entries(timings).map(([name, duration]) => `${name};dur=${duration.toFixed(1)}`).join(", "));
  res.setHeader("X-Analyzer-Response-Bytes", String(Buffer.byteLength(payload)));
  res.type("application/json").send(payload);
}

export async function recognizeBoard(image: { mimeType: string; data: string }): Promise<{ board: BoardTileInput[]; rack: string[] }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new ImageAnalyzeFailure("GEMINI_API_ERROR", 503, "Gemini API key is not configured");
  const model = process.env.GEMINI_TEST_MODEL ?? "gemini-3.8-flash";
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: "Read this Scrabble screenshot. Return only JSON with board (occupied tiles using zero-based row and col, letter, and optional blank) and rack (visible rack letters). If this is not a clear Scrabble board with a visible rack, return {\"board\":[],\"rack\":[]}. Do not guess unreadable tiles." },
          { inline_data: { mime_type: image.mimeType, data: image.data } },
        ] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: { type: "OBJECT", properties: {
            board: { type: "ARRAY", items: { type: "OBJECT", properties: { row: { type: "INTEGER" }, col: { type: "INTEGER" }, letter: { type: "STRING" }, blank: { type: "BOOLEAN" } }, required: ["row", "col", "letter"] } },
            rack: { type: "ARRAY", items: { type: "STRING" } },
          }, required: ["board", "rack"] },
        },
      }),
      signal: AbortSignal.timeout(180_000),
    });
  } catch (error) {
    throw new ImageAnalyzeFailure("GEMINI_API_ERROR", 502, error instanceof Error && error.name === "TimeoutError" ? "Gemini request timed out" : "Gemini request failed");
  }
  if (!response.ok) {
    const status = response.status;
    const reason = status === 401 || status === 403
      ? `Gemini rejected the API credentials (HTTP ${status})`
      : status === 404
        ? `Gemini model is unavailable (HTTP ${status})`
        : status === 429
          ? "Gemini quota or rate limit reached (HTTP 429)"
          : `Gemini returned HTTP ${status}`;
    throw new ImageAnalyzeFailure("GEMINI_API_ERROR", status === 429 ? 429 : 502, reason);
  }
  let payload: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  try {
    payload = await response.json() as typeof payload;
  } catch {
    throw new ImageAnalyzeFailure("OCR_EXTRACTION_FAILED", 502, "Gemini response was not valid JSON");
  }
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new ImageAnalyzeFailure("OCR_EXTRACTION_FAILED", 502, "Gemini response contained no OCR text");
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new ImageAnalyzeFailure("OCR_EXTRACTION_FAILED", 502, "Gemini OCR text was not valid JSON"); }
  const parsed = ocrResponse.safeParse(value);
  if (!parsed.success) throw new ImageAnalyzeFailure("OCR_EXTRACTION_FAILED", 502, "Gemini OCR data failed validation");
  if (parsed.data.rack.length === 0) throw new ImageAnalyzeFailure("IMAGE_NOT_RECOGNIZED", 422, "No Scrabble rack was recognized");
  return parsed.data as { board: BoardTileInput[]; rack: string[] };
}

export const handleAnalyze: RequestHandler = (req, res) => {
  const startedAt = performance.now();
  const timings: TimingMap = {};
  const parsed = analyzeRequest.safeParse(req.body);
  if (!parsed.success) {
    const body: AnalyzeErrorResponse = {
      error: "Invalid analyze request",
      issues: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    };
    res.status(400).json(body);
    return;
  }

  if (parsed.data.filter?.sequence && !rackHasExactSequence(parsed.data.rack, parsed.data.filter.sequence)) {
    res.status(400).json({ error: "Exact sequence must use letters from the rack." } satisfies AnalyzeErrorResponse);
    return;
  }

  // Zod infers keys as optional when strictNullChecks is off, so the parsed shape is asserted.
  const { board, rack, dictionary: dictionaryName, dictionaries, limitPerWordLength, allowInvalidBoardWords, filter, groupOffset, groupSort } = parsed.data as AnalyzeRequest;
  const dictionaryNames = [...new Set(dictionaries ?? [dictionaryName])];
  const analyses: DictionaryAnalysis[] = [];
  const playableWords: AnalyzeResponse["playableWords"] = {};
  const loadedDictionaries: Dictionary[] = [];
  const candidatesByDictionary = new Map<
    DictionaryAnalysis["dictionary"],
    NonNullable<AnalyzeResponse["foresightCandidates"]>
  >();
  for (const name of dictionaryNames) {
    const dictionaryStarted = performance.now();
    let dictionary;
    try {
      dictionary = loadDictionary(name);
    } catch (error) {
      if (error instanceof DictionaryUnavailableError) {
        const body: AnalyzeErrorResponse = { error: error.message };
        res.status(503).json(body);
        return;
      }
      throw error;
    }
    timings[`dictionary-${name.toLowerCase()}`] = performance.now() - dictionaryStarted;
    loadedDictionaries.push(dictionary);
    const result = analyzeBoard(board, rack, dictionary, {
      mode: "summary",
      includeAllMoves: !filter,
      limitPerWordLength,
      allowInvalidBoardWords,
      filter,
      groupOffset,
      groupSort,
      onTiming: ({ moveGenerationMs, resultProcessingMs }) => {
        timings[`moves-${name.toLowerCase()}`] = moveGenerationMs;
        timings[`rank-${name.toLowerCase()}`] = resultProcessingMs;
      },
    });
    if (result.issues.length > 0) {
      const body: AnalyzeErrorResponse = { error: "Board cannot be analyzed", issues: result.issues };
      res.status(400).json(body);
      return;
    }
    analyses.push({ dictionary: name, recommendation: result.recommendation, suggestions: result.suggestions, groups: result.groups, totalWordGroups: result.totalWordGroups, totalPlacements: result.totalPlacements, suggestionCountsByLength: result.suggestionCountsByLength, suggestionCountsByLengthAtLeast30: result.suggestionCountsByLengthAtLeast30, ...(result.warnings.length ? { warnings: result.warnings } : {}) });
    if (result.allMoves) {
      const words = new Set<string>();
      for (const move of result.allMoves) {
        words.add(move.word);
        for (const word of move.crosswords) words.add(word);
      }
      playableWords[name] = [...words].sort();
    }
    candidatesByDictionary.set(name, result.foresightCandidates);
  }
  const primary = analyses.find((analysis) => analysis.dictionary === dictionaryName) ?? analyses[0];
  if (!primary) {
    res.status(400).json({ error: "At least one dictionary is required." });
    return;
  }
  const body: AnalyzeResponse = {
    ...primary, mode: "summary", board, rack, comparisons: analyses,
    sequenceExample: rackSequenceExample(rack, loadedDictionaries),
    foresightCandidates: candidatesByDictionary.get(primary.dictionary) ?? [],
    ...(!filter && { playableWords }),
  };
  sendTimedJson(res, body, startedAt, timings);
};

export const handleAnalyzePlacements: RequestHandler = (req, res) => {
  const startedAt = performance.now();
  const timings: TimingMap = {};
  const parsed = placementAnalyzeRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid placement request",
      issues: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    } satisfies AnalyzeErrorResponse);
    return;
  }

  const input = parsed.data as PlacementAnalysisRequest;
  let dictionary;
  try {
    const dictionaryStarted = performance.now();
    dictionary = loadDictionary(input.dictionary);
    timings[`dictionary-${input.dictionary.toLowerCase()}`] = performance.now() - dictionaryStarted;
  } catch (error) {
    if (error instanceof DictionaryUnavailableError) {
      res.status(503).json({ error: error.message } satisfies AnalyzeErrorResponse);
      return;
    }
    throw error;
  }

  const result = analyzeBoard(input.board, input.rack, dictionary, {
    includeAllMoves: true,
    allowInvalidBoardWords: input.allowInvalidBoardWords,
    onTiming: ({ moveGenerationMs, resultProcessingMs }) => {
      timings.moves = moveGenerationMs;
      timings.rank = resultProcessingMs;
    },
  });
  if (result.issues.length > 0) {
    res.status(400).json({ error: "Board cannot be analyzed", issues: result.issues } satisfies AnalyzeErrorResponse);
    return;
  }

  const placements = (result.allMoves ?? [])
    .filter((move) => move.word === input.word)
    .sort(compareMoves);
  if (placements.length === 0) {
    res.status(404).json({ error: `No legal placements found for ${input.word}.` } satisfies AnalyzeErrorResponse);
    return;
  }
  const body: PlacementAnalysisResponse = {
    mode: "placements",
    dictionary: input.dictionary,
    word: input.word,
    placements,
    totalPlacements: placements.length,
    ...(result.warnings.length ? { warnings: result.warnings } : {}),
  };
  sendTimedJson(res, body, startedAt, timings);
};

export const handleImageAnalyze: RequestHandler = async (req, res) => {
  const startedAt = performance.now();
  const timings: TimingMap = {};
  const parsed = imageAnalyzeRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid image upload", issues: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) });
    return;
  }
  try {
    const { image, dictionary: dictionaryName } = parsed.data as ImageAnalyzeRequest;
    const ocrStarted = performance.now();
    const { board, rack } = await recognizeBoard(image);
    timings.ocr = performance.now() - ocrStarted;
    const dictionaryStarted = performance.now();
    const dictionary = loadDictionary(dictionaryName);
    timings[`dictionary-${dictionaryName.toLowerCase()}`] = performance.now() - dictionaryStarted;
    const result = analyzeBoard(board, rack, dictionary, {
      mode: "summary",
      onTiming: ({ moveGenerationMs, resultProcessingMs }) => {
        timings.moves = moveGenerationMs;
        timings.rank = resultProcessingMs;
      },
    });
    if (result.issues.length > 0) {
      res.status(422).json({ error: "Recognized board cannot be analyzed", issues: result.issues });
      return;
    }
    const comparison: DictionaryAnalysis = { dictionary: dictionaryName, recommendation: result.recommendation, suggestions: result.suggestions, groups: result.groups, totalWordGroups: result.totalWordGroups, totalPlacements: result.totalPlacements, suggestionCountsByLength: result.suggestionCountsByLength, suggestionCountsByLengthAtLeast30: result.suggestionCountsByLengthAtLeast30, ...(result.warnings.length ? { warnings: result.warnings } : {}) };
    const body: AnalyzeResponse = { ...comparison, mode: "summary", board, rack, sequenceExample: rackSequenceExample(rack, [dictionary]), foresightCandidates: result.foresightCandidates, comparisons: [comparison] };
    sendTimedJson(res, body, startedAt, timings);
  } catch (error) {
    const failure = error instanceof ImageAnalyzeFailure
      ? error
      : new ImageAnalyzeFailure("ANALYSIS_FAILED", 500, error instanceof Error ? error.message : "Unexpected move analysis failure");
    logImageAnalyzeFailure(failure);
    const geminiMessage = failure.reason.includes("credentials")
      ? "The AI service credentials were rejected. Please contact the administrator."
      : failure.reason.includes("quota or rate limit")
        ? "The AI service is busy or its quota has been reached. Please try again later."
        : failure.reason.includes("model is unavailable")
          ? "The AI model configuration is unavailable. Please contact the administrator."
          : failure.reason.includes("timed out")
            ? "The AI service did not respond in time. Please try again."
            : "The AI service is temporarily unavailable. Please try again later.";
    const messages = {
      GEMINI_API_ERROR: geminiMessage,
      IMAGE_NOT_RECOGNIZED: "We couldn't find a recognizable Scrabble board and rack in this image.",
      OCR_EXTRACTION_FAILED: "The image was received, but its board and rack data could not be extracted.",
      ANALYSIS_FAILED: "The board was recognized, but move analysis could not be completed.",
    } satisfies Record<ImageAnalyzeErrorCode, string>;
    res.status(failure.status).json({ code: failure.code, error: messages[failure.code] });
  }
};
