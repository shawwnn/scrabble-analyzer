import { initialAnalysis, loadInitialAnalysis } from "./initial-analysis";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalyzeRequest, AnalyzeResponse } from "@shared/api";

const { requestAnalysis } = vi.hoisted(() => ({ requestAnalysis: vi.fn() }));
vi.mock("@/lib/analyze-api", () => ({ requestAnalysis }));

import {
  analysisPositionKey,
  clearSharedAnalysisCache,
  requestSharedAnalysis,
} from "./shared-analysis-cache";

const request: AnalyzeRequest = {
  board: [],
  rack: ["A"],
  dictionaries: ["CSW2024"],
};
const response = { board: [], rack: ["A"] } as AnalyzeResponse;

describe("shared Analyze cache", () => {
  beforeEach(() => {
    clearSharedAnalysisCache();
    requestAnalysis.mockReset();
    requestAnalysis.mockResolvedValue(response);
  });

  it("reuses a completed position result", async () => {
    await requestSharedAnalysis(request);
    await requestSharedAnalysis({ ...request, rack: ["A"] });
    expect(requestAnalysis).toHaveBeenCalledTimes(1);
  });

  it("invalidates when the board or rack changes", async () => {
    await requestSharedAnalysis(request);
    await requestSharedAnalysis({ ...request, rack: ["B"] });
    await requestSharedAnalysis({
      ...request,
      board: [{ row: 7, col: 7, letter: "A" }],
    });
    expect(requestAnalysis).toHaveBeenCalledTimes(3);
  });
});

it("joins simultaneous initial actions and reuses the result after a shuffle", async () => {
  clearSharedAnalysisCache();
  requestAnalysis.mockReset().mockResolvedValue(response);
  const load = () => loadInitialAnalysis(initialAnalysis([], ["A", "T"]));
  expect(await Promise.all([load(), load(), load()])).toEqual([response, response, response]);
  expect(await loadInitialAnalysis(initialAnalysis([], ["T", "A"]))).toBe(response);
  expect(requestAnalysis).toHaveBeenCalledOnce();
});

it("prevents a cleared request from replacing a newer request", async () => {
  clearSharedAnalysisCache();
  let resolveOld: (data: AnalyzeResponse) => void;
  requestAnalysis.mockReset().mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; }));
  const old = requestSharedAnalysis(request);
  clearSharedAnalysisCache();
  const newer = { ...response, rack: ["B"] };
  requestAnalysis.mockResolvedValue(newer);
  expect(await requestSharedAnalysis(request)).toBe(newer);
  resolveOld(response);
  await old;
  expect(await requestSharedAnalysis(request)).toBe(newer);
  expect(requestAnalysis).toHaveBeenCalledTimes(2);
});

it("allows retry after failure and keeps a dictionary override separate", async () => {
  clearSharedAnalysisCache();
  requestAnalysis.mockReset().mockRejectedValueOnce(Error("offline")).mockResolvedValue(response);
  await expect(requestSharedAnalysis(request)).rejects.toThrow("offline");
  await requestSharedAnalysis(request);
  await requestSharedAnalysis({ ...request, allowInvalidBoardWords: true });
  expect(requestAnalysis).toHaveBeenCalledTimes(3);
});

it("matches shuffled racks but separates revised boards and dictionary choices within a turn", () => {
  const key = analysisPositionKey("game:1", initialAnalysis([], ["A", "T"]));
  const shuffled = initialAnalysis([], ["T", "A"]);
  expect(analysisPositionKey("game:1", shuffled)).toBe(key);
  expect(analysisPositionKey("game:2", shuffled)).not.toBe(key);
  expect(analysisPositionKey("game:1", { ...shuffled, dictionaries: ["NWL2023"] })).not.toBe(key);
  const board = [{ row: 7, col: 7, letter: "A" }];
  expect(analysisPositionKey("game:1", { ...shuffled, board })).not.toBe(key);
});
