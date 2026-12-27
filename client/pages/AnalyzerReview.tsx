import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { getSelectedScreenshot, releaseScreenshot, setAnalysisResult } from "@/lib/analyzer-upload-store";
import { getScan, setScan } from "@/lib/screenshot-scanner/session";
import { positionToRequest } from "@/lib/screenshot-scanner/browser";
import { initialAnalysis, loadInitialAnalysis } from "@/lib/initial-analysis";
import type { ScanPosition } from "@/lib/screenshot-scanner/scan";
import { replaceReviewedRackLetter } from "@/lib/rack-review";
import { screenshotReviewChecks } from "@/lib/screenshot-review";
import { parseCoordinate } from "@shared/coordinates";
import { tilePoints } from "@shared/tiles";

function boardKey(coordinate: string) {
  const parsed = parseCoordinate(coordinate);
  return parsed ? `${parsed.row},${parsed.col}` : "";
}

export default function AnalyzerReview() {
  const navigate = useNavigate();
  const [scan] = useState(getScan);
  const [file] = useState(getSelectedScreenshot);
  const preview = useObjectUrl(file);
  const [position, setPosition] = useState<ScanPosition | null>(scan?.position ?? null);
  const [flags, setFlags] = useState(() => [...new Set(scan?.flags.map(flag => flag.location) ?? [])]);
  const [selected, setSelected] = useState(() => scan?.flags.find(flag => !flag.location.startsWith("rack-"))?.location ?? "H8");
  const [letter, setLetter] = useState(() => scan?.position.board[selected] ?? "");
  const [blank, setBlank] = useState(() => Boolean(scan?.position.wildcards[selected]));
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [manualCopy, setManualCopy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    if (!scan) navigate("/analyzer/upload", { replace: true });
    mounted.current = true;
    return () => { mounted.current = false; releaseScreenshot(); setScan(null); };
  }, [navigate, scan]);

  const checks = position ? screenshotReviewChecks(position, flags) : null;
  const draftChanged = Boolean(position && (
    letter !== (position.board[selected] ?? "") || blank !== Boolean(position.wildcards[selected])
  ));
  const canExport = Boolean(checks?.complete && confirmed && !draftChanged && !busy);
  const board = useMemo(() => Object.fromEntries(Object.entries(position?.board ?? {}).map(([coordinate, value]) => [
    boardKey(coordinate),
    { letter: value, points: position?.wildcards[coordinate] ? 0 : tilePoints[value], ...(position?.wildcards[coordinate] ? { wildcard: true } : {}) },
  ])), [position]);
  const flaggedKeys = useMemo(() => new Set(flags.filter(flag => !flag.startsWith("rack-")).map(boardKey).filter(Boolean)), [flags]);

  function invalidate() {
    setConfirmed(false);
    setCopyMessage("");
    setManualCopy(false);
    setError("");
  }

  function updatedSquare(clear = false): ScanPosition | null {
    if (!position) return null;
    if (!clear && !/^[A-Z]$/.test(letter)) {
      setError("Enter one letter A–Z, or explicitly clear the square.");
      return null;
    }
    const next = { ...position, board: { ...position.board }, wildcards: { ...position.wildcards } };
    if (clear) { delete next.board[selected]; delete next.wildcards[selected]; }
    else {
      next.board[selected] = letter;
      if (blank) next.wildcards[selected] = letter;
      else delete next.wildcards[selected];
    }
    return next;
  }

  function commitSquare(next: ScanPosition) {
    setPosition(next);
    setFlags(current => current.filter(location => location !== selected));
    invalidate();
  }

  function selectSquare(coordinate: string) {
    if (!position || coordinate === selected) return;
    let next = position;
    if (draftChanged) {
      next = updatedSquare();
      if (!next) return;
      commitSquare(next);
    }
    setSelected(coordinate);
    setLetter(next.board[coordinate] ?? "");
    setBlank(Boolean(next.wildcards[coordinate]));
    setError("");
  }

  function saveSquare(clear = false) {
    const next = updatedSquare(clear);
    if (!next) return;
    commitSquare(next);
    if (clear) { setLetter(""); setBlank(false); }
  }

  function confirmRackSuggestion(location: string, value: string) {
    if (!position) return;
    const rack = replaceReviewedRackLetter(position.rack, location, value);
    if (rack === null) return;
    setPosition({ ...position, rack });
    setFlags(current => current.filter(flag => flag !== location));
    invalidate();
  }

  async function analyze() {
    if (!position || !canExport) return;
    setBusy(true);
    setError("");
    try {
      const { board, rack } = positionToRequest(position);
      const result = await loadInitialAnalysis(initialAnalysis(board, rack));
      if (!mounted.current) return;
      setAnalysisResult(result);
      releaseScreenshot();
      setScan(null);
      navigate("/analyzer/results", { replace: true });
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : "Move analysis failed.");
    } finally { if (mounted.current) setBusy(false); }
  }

  function saveJson() {
    if (!position || !canExport) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(position, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "scrabble-position.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyJson() {
    if (!position || !canExport) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(position, null, 2));
      setCopyMessage("JSON copied.");
    } catch {
      setManualCopy(true);
      setCopyMessage("Clipboard unavailable. Select and copy the JSON below.");
    }
  }

  if (!position || !checks) return null;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Screenshot analysis" title="Review the board" description="Check the detected tiles against your screenshot before copying or analyzing." />
      <section className="space-y-4 rounded-2xl border border-border bg-card p-3 md:p-6">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <div className="min-w-0 space-y-3">
            <p className="text-sm text-muted-foreground">Select a square to edit it. Orange outlines need review.</p>
            <ScrabbleBoard board={board} reviewSelectedKey={boardKey(selected)} reviewFlaggedKeys={flaggedKeys}
              onCellClick={(row, col) => selectSquare(`${String.fromCharCode(65 + col)}${row + 1}`)} />
            <div className="space-y-2">
              <label htmlFor="review-rack" className="block font-medium">Rack, left to right</label>
              <input id="review-rack" value={position.rack} maxLength={7} onChange={event => {
                setPosition({ ...position, rack: event.target.value.toUpperCase().replace(/[^A-Z?]/g, "") });
                invalidate();
              }} className="w-full rounded border border-input bg-background p-2 font-mono uppercase" />
              <p className="text-sm text-muted-foreground">Use ? for an unassigned blank.</p>
              {scan?.flags.filter(flag => flags.includes(flag.location) && flag.location.startsWith("rack-") && flag.alternatives?.length).map(flag => {
                const index = Number(flag.location.slice(5)) - 1;
                if (index < 0 || index >= position.rack.length) return null;
                return <div key={flag.location} className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">Check rack tile {index + 1}</span>
                  {flag.alternatives?.map(value => <button key={value} type="button" data-action-id="scan-rack-suggestion"
                    aria-label={`Confirm rack tile ${index + 1} as ${value}`}
                    className="rounded border border-orange-500 px-3 py-2 text-sm"
                    onClick={() => confirmRackSuggestion(flag.location, value)}>{value}</button>)}
                </div>;
              })}
              {flags.some(flag => flag.startsWith("rack-")) && <button data-action-id="scan-confirm-rack" type="button"
                className="rounded border border-border px-3 py-2 text-sm" onClick={() => {
                  if (!/^[A-Z?]{1,7}$/.test(position.rack)) { setError("Check the rack first."); return; }
                  setFlags(current => current.filter(flag => !flag.startsWith("rack-")));
                  invalidate();
                }}>Confirm rack</button>}
            </div>
          </div>
          {preview && <div className="min-w-0">
            <details className="rounded-xl border border-border p-3 lg:hidden">
              <summary className="cursor-pointer font-medium">View original screenshot</summary>
              <img src={preview} alt="Original Scrabble screenshot" className="mx-auto mt-3 max-h-96 max-w-full object-contain" />
            </details>
            <div className="hidden rounded-xl border border-border p-3 lg:block">
              <p className="font-medium">Original screenshot</p>
              <img src={preview} alt="Original Scrabble screenshot" className="mx-auto mt-3 max-h-[70vh] max-w-full object-contain" />
            </div>
          </div>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <strong>{selected}</strong>
          <input aria-label="Selected square letter" value={letter} maxLength={1} onChange={event => {
            setLetter(event.target.value.toUpperCase().replace(/[^A-Z]/g, "")); invalidate();
          }} className="w-14 rounded border border-input bg-background p-2 text-center" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={blank} onChange={event => { setBlank(event.target.checked); invalidate(); }} /> Wildcard</label>
          <button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground" data-action-id="scan-save-square" onClick={() => saveSquare()}>Save square</button>
          <button type="button" className="rounded border border-border px-3 py-2" data-action-id="scan-clear-square" onClick={() => saveSquare(true)}>Clear square</button>
          {draftChanged && <button type="button" data-action-id="scan-discard-square" className="rounded border border-border px-3 py-2" onClick={() => {
            setLetter(position.board[selected] ?? ""); setBlank(Boolean(position.wildcards[selected])); invalidate();
          }}>Discard edit</button>}
        </div>
        {flags.length > 0 && <div className="flex flex-wrap gap-2">
          <span className="w-full text-sm font-medium">Review remaining</span>
          {flags.map(flag => <button key={flag} type="button" className="rounded border border-orange-500 px-3 py-2 text-sm" onClick={() => {
            if (flag.startsWith("rack-")) document.getElementById("review-rack")?.focus();
            else selectSquare(flag);
          }}>{flag}</button>)}
        </div>}
        <div aria-live="polite" className="space-y-1 rounded-xl border border-border p-3 text-sm">
          <p>Board · {checks.boardPassed}/{checks.boardTotal} passed</p>
          <p>Rack · {checks.rackPassed}/{checks.rackTotal} passed</p>
          <p className="text-muted-foreground">Counts cover detected tiles. Compare every tile with the screenshot to catch missed or misread letters.</p>
        </div>
        {draftChanged && <p className="text-sm text-muted-foreground">Save, clear or discard the selected edit before confirming.</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={!checks.complete || draftChanged || busy}
          onChange={event => { setConfirmed(event.target.checked); setCopyMessage(""); setManualCopy(false); }} />
          I checked the board, rack and wildcards against the screenshot.
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!canExport} data-action-id="scan-analyze" onClick={() => void analyze()} className="rounded bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">{busy ? "Analyzing…" : "Analyze moves"}</button>
          <button type="button" disabled={!canExport} data-action-id="scan-copy-json" onClick={() => void copyJson()} className="rounded border border-border px-4 py-2 disabled:opacity-50">Copy JSON</button>
          <button type="button" disabled={!canExport} data-action-id="scan-save-json" onClick={saveJson} className="rounded border border-border px-4 py-2 disabled:opacity-50">Save JSON</button>
          <button type="button" disabled={busy} data-action-id="scan-reselect" onClick={() => navigate("/analyzer/upload")} className="rounded border border-border px-4 py-2">Choose another screenshot</button>
        </div>
        {copyMessage && <p role="status" className="text-sm">{copyMessage}</p>}
        {manualCopy && <textarea aria-label="Reviewed JSON" readOnly value={JSON.stringify(position, null, 2)} onFocus={event => event.currentTarget.select()}
          className="min-h-40 w-full rounded border border-input bg-background p-3 font-mono text-xs" />}
      </section>
      {scan && <details className="rounded-xl border border-border p-3 text-sm" data-action-id="scan-diagnostics">
        <summary className="cursor-pointer font-medium">Scan diagnostics</summary>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt>Geometry</dt><dd>{scan.geometryMethod === "markers" ? "Marker fallback" : "Native"}</dd>
          <dt>Working image</dt><dd>{scan.diagnostics.width} × {scan.diagnostics.height}</dd>
          <dt>Decode</dt><dd>{Math.round(scan.diagnostics.decodeMs)} ms</dd>
          <dt>Worker round trip</dt><dd>{Math.round(scan.diagnostics.workerRoundTripMs)} ms</dd>
          <dt>Total scan</dt><dd>{Math.round(scan.diagnostics.totalMs)} ms</dd>
        </dl>
        <p className="mt-2 text-muted-foreground">Timing includes worker startup and any fallback download. Memory is not measured here.</p>
      </details>}
    </div>
  );
}
