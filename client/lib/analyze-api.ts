import type {
  AnalyzeErrorResponse,
  AnalyzeRequest,
  AnalyzeResponse,
  AnalyzerWarmupResponse,
  DictionaryName,
  PlacementAnalysisRequest,
  PlacementAnalysisResponse,
} from "@shared/api";
import { startAnalyzerMeasurement } from "@/lib/analyzer-performance";

export class AnalysisRequestError extends Error {
  constructor(message: string, readonly issues: string[] = []) {
    super(message);
    this.name = "AnalysisRequestError";
  }
}

export async function requestAnalyzerWarmup(
  dictionaries: readonly DictionaryName[],
): Promise<AnalyzerWarmupResponse> {
  const query = new URLSearchParams({ dictionaries: dictionaries.join(",") });
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`/api/analyzer/warm?${query.toString()}`, {
      signal: controller.signal,
    });
    const body = (await response.json()) as
      | AnalyzerWarmupResponse
      | AnalyzeErrorResponse;
    if (!response.ok) {
      const message = "error" in body ? body.error : "Analyzer warm-up failed.";
      throw new AnalysisRequestError(
        message,
        "issues" in body ? body.issues ?? [] : [],
      );
    }
    return body as AnalyzerWarmupResponse;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function requestAnalysis(request: AnalyzeRequest): Promise<AnalyzeResponse> {
  const measurement = startAnalyzerMeasurement("request");
  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    const body = (await response.json()) as AnalyzeResponse | AnalyzeErrorResponse;
    if (!response.ok) {
      const message = "error" in body ? body.error : "Analysis failed.";
      throw new AnalysisRequestError(message, "issues" in body ? body.issues ?? [] : []);
    }
    return body as AnalyzeResponse;
  } finally {
    measurement.end();
  }
}

export async function requestWordPlacements(
  request: PlacementAnalysisRequest,
  options: { signal?: AbortSignal } = {},
): Promise<PlacementAnalysisResponse> {
  const measurement = startAnalyzerMeasurement("placement-request");
  try {
    const response = await fetch("/api/analyze/placements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: options.signal,
    });
    const body = (await response.json()) as PlacementAnalysisResponse | AnalyzeErrorResponse;
    if (!response.ok) {
      const message = "error" in body ? body.error : "Placement analysis failed.";
      throw new AnalysisRequestError(message, "issues" in body ? body.issues ?? [] : []);
    }
    return body as PlacementAnalysisResponse;
  } finally {
    measurement.end();
  }
}

export function boardDictionaryIssues(reason: unknown): string[] {
  if (!(reason instanceof AnalysisRequestError)) return [];
  const { issues } = reason;
  return issues.every(issue => issue.includes("on the board is not in the word list.")) ? issues : [];
}
