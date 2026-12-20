import type { AnalyzeErrorResponse } from "@shared/api";
import type {
  ForesightRequest,
  ForesightResponse,
  ForesightStreamEvent,
} from "@shared/foresight";
import type {
  DefensiveForesightRequest,
  DefensiveForesightResponse,
} from "@shared/foresight-defensive-contract";

export function foresightStreamFailureResult(
  previous: ForesightResponse | null,
  reason: unknown,
): ForesightResponse {
  const detail = reason instanceof Error ? reason.message : "Foresight failed.";
  if (previous?.scenarios.length || previous?.candidateGroups?.length) {
    return {
      ...previous,
      status: "error",
      message: `Deep search stopped early. Partial results are shown. ${detail}`,
    };
  }
  return { status: "error", scenarios: [], message: detail };
}

export async function requestForesight(
  request: ForesightRequest,
  onProgress?: (response: ForesightResponse) => void,
  options: { signal?: AbortSignal } = {},
): Promise<ForesightResponse> {
  performance.mark("foresight-offensive-request");
  const response = await fetch("/api/foresight", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: options.signal,
  });
  if (!response.ok) {
    const body = (await response.json()) as AnalyzeErrorResponse;
    throw new Error("error" in body ? body.error : "Foresight failed.");
  }
  if (!response.headers.get("content-type")?.includes("ndjson"))
    return (await response.json()) as ForesightResponse;

  const reader = response.body?.getReader();
  if (!reader) throw new Error("Foresight stream is unavailable.");
  const decoder = new TextDecoder();
  let buffer = "";
  let complete: ForesightResponse | undefined;
  const consumeLine = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as ForesightStreamEvent;
    if (event.type === "progress") onProgress?.(event.response);
    else if (event.type === "complete") complete = event.response;
    else throw new Error(event.message || "Foresight calculation failed.");
  };
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(consumeLine);
    if (done) break;
  }
  consumeLine(buffer);
  if (!complete) throw new Error("Foresight stream ended without a result.");
  return complete;
}

export async function requestDefensiveForesight(
  request: DefensiveForesightRequest,
  options: { signal?: AbortSignal } = {},
): Promise<DefensiveForesightResponse> {
  performance.mark("foresight-defensive-request");
  const response = await fetch("/api/foresight/defensive", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: options.signal,
  });
  const body = (await response.json()) as DefensiveForesightResponse & {
    error?: string;
  };
  if (!response.ok)
    throw new Error(body.error ?? "Defensive Foresight failed.");
  return body;
}
