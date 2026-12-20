import { initialAnalysis, loadInitialAnalysis } from "./initial-analysis";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalyzeRequest, AnalyzeResponse } from "@shared/api";

const { requestAnalysis } = vi.hoisted(() => ({ requestAnalysis: vi.fn() }));
vi.mock("@/lib/analyze-api", () => ({ requestAnalysis }));

import {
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
