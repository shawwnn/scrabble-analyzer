import { useState } from "react";
import {
  ANALYZER_JSON_EXAMPLE,
  parseAnalyzerJson,
  type ParsedAnalyzerJson,
} from "@/lib/analyzer-json";
import { Textarea } from "@/components/ui/textarea";
import type { BoardTile } from "@/lib/game-data";

type Props = {
  onLoad: (board: Record<string, BoardTile>, rack: string) => void;
  autoFocus?: boolean;
  alwaysExpanded?: boolean;
  draft?: { value: string; onChange: (value: string) => void };
  requirePreview?: boolean;
};

export default function JsonBoardLoader({
  onLoad,
  autoFocus = false,
  alwaysExpanded = false,
  draft,
  requirePreview = false,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [localValue, setLocalValue] = useState("");
  const value = draft?.value ?? localValue;
  const setValue = draft?.onChange ?? setLocalValue;
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState("");
  const [preview, setPreview] = useState<ParsedAnalyzerJson | null>(null);

  function parseInput(): ParsedAnalyzerJson | null {
    try {
      const parsed = parseAnalyzerJson(value);
      setError("");
      return parsed;
    } catch (reason) {
      setLoaded("");
      setPreview(null);
      setError(
        reason instanceof Error ? reason.message : "Unable to read this JSON.",
      );
      return null;
    }
  }

  function previewJson(): void {
    const parsed = parseInput();
    if (parsed) setPreview(parsed);
  }

  function loadJson(): void {
    const parsed = parseInput();
    if (!parsed) return;
    onLoad(parsed.board, parsed.rack);
    setPreview(parsed);
    setLoaded(
      `Loaded ${Object.keys(parsed.board).length} board tile${Object.keys(parsed.board).length === 1 ? "" : "s"} and ${parsed.rack.length} rack tile${parsed.rack.length === 1 ? "" : "s"}.`,
    );
  }

  function clearFeedback(): void {
    setError("");
    setLoaded("");
    setPreview(null);
  }

  const previewCoordinates = preview?.coordinates.join(" · ") || "Empty board";
  const isExpanded = alwaysExpanded || expanded;

  return (
    <section
      className="space-y-1.5 rounded-xl border border-border bg-card p-2"
      aria-label="Load board and rack JSON"
    >
      {!alwaysExpanded && (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
          className="flex w-full min-w-0 items-center gap-1.5 text-left"
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Paste JSON
          </span>
          <span className="truncate text-xs font-semibold text-muted-foreground">
            Board map + rack
          </span>
          <span
            aria-hidden="true"
            className="ml-auto text-xs text-muted-foreground"
          >
            {expanded ? "▴" : "▾"}
          </span>
        </button>
      )}
      {isExpanded && (
        <div
          className={alwaysExpanded ? "pt-0" : "border-t border-border pt-1.5"}
        >
          <p className="text-xs leading-5 text-muted-foreground">
            Paste a board coordinate map and rack string using the example
            below. Board coordinates use A1-O15.
          </p>
          <Textarea
            value={value}
            placeholder={ANALYZER_JSON_EXAMPLE}
            onChange={(event) => {
              setValue(event.target.value);
              clearFeedback();
            }}
            spellCheck={false}
            rows={7}
            className="mt-2 font-mono text-xs"
            aria-label="Board and rack JSON"
            autoFocus={autoFocus}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!requirePreview && (
              <button
                type="button"
                onClick={previewJson}
                className="min-h-11 rounded-md border border-input bg-background px-3 text-xs font-semibold"
              >
                Preview
              </button>
            )}
            <button
              type="button"
              onClick={requirePreview && !preview ? previewJson : loadJson}
              className="min-h-11 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              {requirePreview
                ? preview
                  ? "Replace position"
                  : "Review replacement"
                : "Load JSON"}
            </button>
          </div>
          {preview && (
            <div
              role="status"
              className="mt-2 rounded-lg border border-sky-200 bg-sky-50 p-2 text-xs text-sky-900"
            >
              <p className="font-bold">Preview</p>
              <p className="mt-1">
                {preview.coordinates.length} board tile
                {preview.coordinates.length === 1 ? "" : "s"} · Rack:{" "}
                <code>{preview.rack}</code>
              </p>
              <p className="mt-1 break-words text-sky-800">
                {previewCoordinates}
              </p>
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="mt-2 whitespace-pre-line break-words rounded-lg bg-rose-50 p-2 text-xs font-semibold leading-5 text-rose-700"
            >
              {error}
            </p>
          )}
          {loaded && (
            <p
              role="status"
              className="mt-2 text-xs font-semibold text-emerald-700"
            >
              {loaded}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
