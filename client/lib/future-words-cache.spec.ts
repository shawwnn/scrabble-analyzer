import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FutureWordsRequest, FutureWordsResponse } from "@shared/api";
import { clearFutureWordsCache, getCachedFutureWords, requestCachedFutureWords } from "@/lib/future-words-cache";

const request: FutureWordsRequest = {
  rack: ["B", "I", "D", "E", "D", "E", "E"],
  bag: ["A", "R", "S"],
  dictionaries: ["CSW2024"],
  sequence: "BIDE",
  maxBagTiles: 2,
};
const result: FutureWordsResponse = {
  results: [{ dictionary: "CSW2024", words: [{ word: "ABIDER", bagTiles: ["A", "R"] }], total: 1 }],
  pageSize: 100,
};
const fetchMock = vi.fn();

describe("future words cache", () => {
  beforeEach(() => {
    clearFutureWordsCache();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("reuses completed searches across remounts and tile order changes", async () => {
    await requestCachedFutureWords(request);
    const reordered = { ...request, rack: [...request.rack].reverse(), bag: [...request.bag].reverse(), sequence: "bide" };
    expect(getCachedFutureWords(reordered)).toEqual(result);
    expect(await requestCachedFutureWords(reordered)).toEqual(result);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("separates different searches, sorts, and pages", async () => {
    await requestCachedFutureWords(request);
    await requestCachedFutureWords({ ...request, sequence: "IDE" });
    await requestCachedFutureWords({ ...request, maxBagTiles: 1 });
    await requestCachedFutureWords({ ...request, bag: ["A"] });
    await requestCachedFutureWords({ ...request, sort: "alphabetical" });
    await requestCachedFutureWords({ ...request, sort: "alphabetical", direction: "descending" });
    await requestCachedFutureWords({ ...request, offset: 100 });
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });

  it("shares pending requests and retries failures", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Unavailable" }) });
    const first = requestCachedFutureWords(request);
    expect(requestCachedFutureWords(request)).toBe(first);
    await expect(first).rejects.toThrow("Unavailable");
    expect(getCachedFutureWords(request)).toBeNull();
    await expect(requestCachedFutureWords(request)).resolves.toEqual(result);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
