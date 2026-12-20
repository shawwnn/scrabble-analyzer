import type { AnalyzeResponse } from "@shared/api";
import { analyzeBoard } from "../../server/lib/analyze";
import { createDictionary } from "../../server/lib/dictionary";
import { clearSharedAnalysisCache } from "./shared-analysis-cache";
import { beforeEach, expect, it, vi } from "vitest";
import { HintSession } from "./hint-session";
import { initialAnalysis } from "./initial-analysis";
import { requestAnalysis } from "./analyze-api";

vi.mock("./analyze-api", () => ({ requestAnalysis: vi.fn() }));
const rack = [..."CATS"];
const request = initialAnalysis([], rack);
const position = { request, tiles: [], turn: "one" };
const result = analyzeBoard([], rack, createDictionary(["CATS"]), { mode: "summary" });
const data: AnalyzeResponse = {
  ...result, rack, board: [], dictionary: "CSW2024", comparisons: [], mode: "summary",
  playableWords: { CSW2024: ["CATS"] },
};
const api = vi.mocked(requestAnalysis);
beforeEach(() => {
  clearSharedAnalysisCache();
  api.mockReset().mockResolvedValue(data);
});

it("drops old responses and errors across turns and unmount", async () => {
  const session = new HintSession();
  session.update(position);
  vi.mocked(requestAnalysis).mockRejectedValueOnce(Error("obsolete"));
  const old = session.analyze();
  session.update({ ...position, turn: "two" });
  session.update(position);
  expect(await old).toBeNull();
});

it("permits retries but discards a success when the active override changes or the session ends", async () => {
  const session = new HintSession();
  session.update(position);
  api.mockRejectedValueOnce(Error("offline"));
  await expect(session.analyze()).rejects.toThrow("offline");
  const old = session.analyze();
  session.update({ ...position, request: initialAnalysis([], rack, true) });
  expect(await old).toBeNull();
  expect(await session.analyze()).toBe(data);
  expect(api).toHaveBeenCalledTimes(3);
  const pending = session.analyze();
  session.update(null);
  expect(await pending).toBeNull();
});

it("shares a search without consuming an extra hint or exposing results", async () => {
  const session = new HintSession();
  session.update({ ...position, tiles: data.groups[0].bestMove.tiles });
  const [check, first, duplicate] = await Promise.all([session.check(), session.hint(), session.hint()]);
  expect(check.status).toBe("success");
  expect(first).toEqual({ unlocked: 1, messages: ["Think of a 4-letter word."], hasPlays: true });
  expect(duplicate).toBeNull();
  expect(await session.analyze()).toBe(data);
  expect(api).toHaveBeenCalledOnce();
  const old = session.check();
  session.update(position);
  expect(await old).toBeNull();
});
