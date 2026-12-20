import type { AnalyzeRequest, AnalyzeResponse } from "@shared/api";
import { requestAnalysis } from "@/lib/analyze-api";

const completed = new Map<string, AnalyzeResponse>();
const inFlight = new Map<string, Promise<AnalyzeResponse>>();

export function analysisRequestKey(request: AnalyzeRequest): string {
  return JSON.stringify({
    ...request,
    board: [...request.board].sort((left, right) =>
      `${left.row},${left.col}`.localeCompare(`${right.row},${right.col}`),
    ),
    rack: [...request.rack].sort(),
    dictionaries: request.dictionaries ? [...request.dictionaries].sort() : [],
  });
}

export function analysisPositionKey(turn: string, request: AnalyzeRequest): string {
  return JSON.stringify([turn, analysisRequestKey(request)]);
}

export function getSharedAnalysis(request: AnalyzeRequest): AnalyzeResponse | null {
  return completed.get(analysisRequestKey(request)) ?? null;
}

export function requestSharedAnalysis(
  request: AnalyzeRequest,
): Promise<AnalyzeResponse> {
  const key = analysisRequestKey(request);
  const cached = completed.get(key);
  if (cached) return Promise.resolve(cached);
  const pending = inFlight.get(key);
  if (pending) return pending;

  const next = requestAnalysis(request).then((result) => {
    if (inFlight.get(key) === next) {
      completed.set(key, result);
      inFlight.delete(key);
    }
    return result;
  }, (error) => {
    if (inFlight.get(key) === next) inFlight.delete(key);
    throw error;
  });
  inFlight.set(key, next);
  return next;
}

export function clearSharedAnalysisCache(): void {
  completed.clear();
  inFlight.clear();
}
