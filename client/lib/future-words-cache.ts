import type { FutureWordsRequest, FutureWordsResponse } from "@shared/api";

const completed = new Map<string, FutureWordsResponse>();
const inFlight = new Map<string, Promise<FutureWordsResponse>>();
const MAX_CACHED_SEARCHES = 64;

function keyFor(request: FutureWordsRequest): string {
  const sort = request.sort ?? "length";
  return JSON.stringify({
    rack: request.rack.map((tile) => tile.toUpperCase()).sort(),
    bag: request.bag.map((tile) => tile.toUpperCase()).sort(),
    dictionaries: request.dictionaries,
    sequence: request.sequence.trim().toUpperCase(),
    maxBagTiles: request.maxBagTiles,
    offset: request.offset ?? 0,
    sort,
    direction: request.direction ?? (sort === "alphabetical" ? "ascending" : "descending"),
  });
}

export function getCachedFutureWords(request: FutureWordsRequest): FutureWordsResponse | null {
  return completed.get(keyFor(request)) ?? null;
}

export function requestCachedFutureWords(request: FutureWordsRequest): Promise<FutureWordsResponse> {
  const key = keyFor(request);
  const cached = completed.get(key);
  if (cached) return Promise.resolve(cached);
  const pending = inFlight.get(key);
  if (pending) return pending;

  const next = fetch("/api/analyze/future-words", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  }).then(async (response) => {
    const body = await response.json() as FutureWordsResponse & { error?: string };
    if (!response.ok) throw new Error(body.error ?? "Unable to search future words.");
    if (inFlight.get(key) !== next) return body;
    if (completed.size >= MAX_CACHED_SEARCHES) {
      completed.delete(completed.keys().next().value!);
    }
    completed.set(key, body);
    return body;
  }).finally(() => { if (inFlight.get(key) === next) inFlight.delete(key); });
  inFlight.set(key, next);
  return next;
}

export function clearFutureWordsCache(): void {
  completed.clear();
  inFlight.clear();
}
