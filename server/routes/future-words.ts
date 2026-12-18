import type { RequestHandler } from "express";
import { z } from "zod";
import { DICTIONARY_NAMES, type FutureWordsRequest, type FutureWordsResponse } from "../../shared/api.js";
import { rackHasExactSequence } from "../../shared/exact-sequence.js";
import { findFutureWords } from "../lib/future-words.js";
import { DictionaryUnavailableError, loadDictionary } from "../lib/dictionary.js";

const requestSchema = z.object({
  rack: z.array(z.string().regex(/^[A-Za-z?]$/)).min(1).max(7),
  sequence: z.string().regex(/^[A-Za-z]+$/),
  bag: z.array(z.string().regex(/^[A-Za-z?]$/)).max(100),
  dictionaries: z.array(z.enum(DICTIONARY_NAMES)).min(1).max(2),
  maxBagTiles: z.number().int().min(0).max(5),
  offset: z.number().int().min(0).max(500_000).optional(),
  sort: z.enum(["length", "alphabetical"]).optional(),
  direction: z.enum(["ascending", "descending"]).optional(),
});

const PAGE_SIZE = 100;

export const handleFutureWords: RequestHandler = (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid future word search." });
    return;
  }
  const input = parsed.data as FutureWordsRequest;
  const rack = input.rack.map((tile) => tile.toUpperCase());
  const sequence = input.sequence.toUpperCase();
  const bag = input.bag.map((tile) => tile.toUpperCase());
  if (!rackHasExactSequence(rack, sequence)) {
    res.status(400).json({ error: "Exact sequence must use letters from the rack." });
    return;
  }
  try {
    const results = [...new Set(input.dictionaries)].map((name) => {
      const words = findFutureWords(loadDictionary(name), rack, sequence, bag, input.maxBagTiles);
      const alphabetical = input.sort === "alphabetical";
      const direction = input.direction ?? (alphabetical ? "ascending" : "descending");
      const factor = direction === "ascending" ? 1 : -1;
      words.sort(alphabetical
        ? (a, b) => factor * a.word.localeCompare(b.word)
        : (a, b) => factor * (a.word.length - b.word.length) || a.word.localeCompare(b.word));
      return { dictionary: name, total: words.length, words: words.slice(input.offset ?? 0, (input.offset ?? 0) + PAGE_SIZE) };
    });
    res.json({ results, pageSize: PAGE_SIZE } satisfies FutureWordsResponse);
  } catch (error) {
    if (error instanceof DictionaryUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }
    throw error;
  }
};
