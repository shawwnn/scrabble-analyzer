import { useEffect, useRef, useState } from "react";
import type { DictionaryName, FutureWordsRequest, FutureWordsResponse } from "@shared/api";
import { rackHasExactSequence } from "@shared/exact-sequence";
import { FutureSuggestionGroups } from "@/components/analyzer/SuggestionGroupTables";
import { getCachedFutureWords, requestCachedFutureWords } from "@/lib/future-words-cache";

type Props = {
  rack: string[];
  bag: string[];
  dictionaries: DictionaryName[];
  sequence: string;
  maxBagTiles: number;
  compact?: boolean;
  sort: "length" | "alphabetical";
  direction: "ascending" | "descending";
};

export default function FutureWordsPanel({ rack, bag, dictionaries, sequence, maxBagTiles, compact = false, sort, direction }: Props) {
  function makeRequest(offset: number): FutureWordsRequest {
    return { rack, bag, dictionaries, sequence: sequence.trim().toUpperCase(), maxBagTiles, offset, sort, direction };
  }
  const [results, setResults] = useState<FutureWordsResponse | null>(
    () => getCachedFutureWords(makeRequest(0)),
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    setResults(getCachedFutureWords(makeRequest(0)));
    setOffset(0);
    void search(0);
    return () => { requestRef.current += 1; };
  }, [sort, direction]);

  async function search(nextOffset: number): Promise<void> {
    const literal = sequence.trim().toUpperCase();
    if (!/^[A-Z]+$/.test(literal) || !rackHasExactSequence(rack, literal)) {
      setError("Enter a sequence using exact letters from the rack.");
      return;
    }
    const request = ++requestRef.current;
    setError("");
    const query = makeRequest(nextOffset);
    setLoading(!getCachedFutureWords(query));
    try {
      const body = await requestCachedFutureWords(query);
      if (request !== requestRef.current) return;
      setResults((previous) => nextOffset === 0 || !previous ? body : {
        ...body,
        results: body.results.map((entry) => ({
          ...entry,
          words: [...(previous.results.find((item) => item.dictionary === entry.dictionary)?.words ?? []), ...entry.words],
        })),
      });
      setOffset(nextOffset);
    } catch (reason) {
      if (request === requestRef.current) setError(reason instanceof Error ? reason.message : "Unable to search future words.");
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }

  return <div className="space-y-3">
    <p className="text-sm font-semibold text-muted-foreground">
      Future words · up to {maxBagTiles} bag tiles
    </p>
    {loading && <p role="status" className="text-xs text-muted-foreground">Searching future words…</p>}
    {error && <p role="alert" className="text-xs font-semibold text-destructive">{error}</p>}
    {results && <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Future word possibilities · no board score or placement</span>
      </div>
      <FutureSuggestionGroups results={results.results} compact={compact} sort={sort} />
      {results.results.some((entry) => entry.words.length < entry.total) && <button type="button" disabled={loading} onClick={() => void search(offset + results.pageSize)} className="min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-primary disabled:opacity-50">{loading ? "Loading…" : "Show more future words"}</button>}
    </div>}
  </div>;
}
