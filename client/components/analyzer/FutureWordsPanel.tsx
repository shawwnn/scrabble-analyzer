import { useEffect, useRef, useState, type FormEvent } from "react";
import type { DictionaryName, FutureWordsResponse } from "@shared/api";
import { rackHasExactSequence } from "@shared/exact-sequence";

type Props = {
  rack: string[];
  bag: string[];
  dictionaries: DictionaryName[];
  sequence: string;
  example?: string;
  maxBagTiles: number;
  onSequenceChange: (value: string) => void;
  onMaxBagTilesChange: (value: number) => void;
};

export default function FutureWordsPanel({ rack, bag, dictionaries, sequence, example, maxBagTiles, onSequenceChange, onMaxBagTilesChange }: Props) {
  const [results, setResults] = useState<FutureWordsResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sort, setSort] = useState<"length" | "alphabetical">("length");
  const [offset, setOffset] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => () => { requestRef.current += 1; }, []);

  async function search(nextOffset = 0, nextSort = sort): Promise<void> {
    const literal = sequence.trim().toUpperCase();
    if (!/^[A-Z]+$/.test(literal) || !rackHasExactSequence(rack, literal)) {
      setError("Enter a sequence using exact letters from the rack.");
      return;
    }
    const request = ++requestRef.current;
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/analyze/future-words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rack, bag, dictionaries, sequence: literal, maxBagTiles, offset: nextOffset, sort: nextSort }),
      });
      const body = await response.json() as FutureWordsResponse & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Unable to search future words.");
      if (request !== requestRef.current) return;
      setResults(nextOffset === 0 || !results ? body : {
        ...body,
        results: body.results.map((entry) => ({
          ...entry,
          words: [...(results.results.find((item) => item.dictionary === entry.dictionary)?.words ?? []), ...entry.words],
        })),
      });
      setOffset(nextOffset);
      setSort(nextSort);
    } catch (reason) {
      if (request === requestRef.current) setError(reason instanceof Error ? reason.message : "Unable to search future words.");
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void search();
  }

  return <div className="space-y-3">
    <form onSubmit={submit} className="rounded-lg border border-border bg-muted/30 p-2 sm:rounded-xl sm:p-3">
      <p className="hidden text-xs text-muted-foreground md:block">The sequence stays together and uses rack tiles. Add up to five tiles available in the bag; the other rack tiles may be used too.</p>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_3.5rem_4.5rem] items-end gap-2 md:mt-2 md:grid-cols-[minmax(0,1fr)_4rem_5rem]">
        <label className="min-w-0 text-[11px] font-semibold text-muted-foreground">Exact sequence
          <input value={sequence} onChange={(event) => { requestRef.current += 1; setLoading(false); onSequenceChange(event.target.value.toUpperCase()); setResults(null); }} maxLength={7} placeholder={example ? `e.g. ${example}` : "Two rack letters"} aria-label="Exact sequence" className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-2 text-sm font-bold uppercase" />
        </label>
        <label className="text-[11px] font-semibold text-muted-foreground">Bag tiles
          <select aria-label="Maximum bag tiles" value={maxBagTiles} onChange={(event) => { requestRef.current += 1; setLoading(false); onMaxBagTilesChange(Number(event.target.value)); setResults(null); }} className="mt-1 h-10 w-full min-w-0 rounded-lg border border-input bg-background px-1 text-sm">
            {Array.from({ length: 6 }, (_, count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
        <button type="submit" disabled={loading} className="h-10 w-full min-w-0 truncate rounded-lg bg-primary px-1 text-xs font-semibold text-primary-foreground disabled:opacity-50">{loading ? "Searching…" : "Search"}</button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs font-semibold text-destructive">{error}</p>}
    </form>
    {results && <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Future word possibilities · no board score or placement</span>
        <select aria-label="Sort future words" value={sort} onChange={(event) => void search(0, event.target.value as "length" | "alphabetical")} className="rounded-lg border border-input bg-background px-2 py-1.5 text-foreground">
          <option value="length">Length</option><option value="alphabetical">A–Z</option>
        </select>
      </div>
      {results.results.map(({ dictionary, words, total }) => <section key={dictionary} className="overflow-hidden rounded-xl border border-border">
        <h3 className="border-b border-border bg-muted/40 px-3 py-2 text-sm font-semibold">{dictionary} · {total} words</h3>
        {words.length === 0 ? <p className="p-3 text-sm text-muted-foreground">No matching future words with these bag tiles.</p> :
          <ul className="divide-y divide-border">{words.map(({ word, bagTiles }) => <li key={word} className="flex items-center justify-between gap-2 px-3 py-2 text-sm"><strong>{word}</strong><span className="text-xs text-muted-foreground">{bagTiles.length ? `Bag: ${bagTiles.join(" ")}` : "Rack only"}</span></li>)}</ul>}
      </section>)}
      {results.results.some((entry) => entry.words.length < entry.total) && <button type="button" disabled={loading} onClick={() => void search(offset + results.pageSize)} className="min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-primary disabled:opacity-50">{loading ? "Loading…" : "Show more future words"}</button>}
    </div>}
  </div>;
}
