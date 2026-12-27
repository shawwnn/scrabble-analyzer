import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { getSelectedScreenshot, releaseScreenshot, setAnalysisResult } from "@/lib/analyzer-upload-store";
import { getScan, setScan } from "@/lib/screenshot-scanner/session";
import { positionToRequest } from "@/lib/screenshot-scanner/browser";
import { initialAnalysis, loadInitialAnalysis } from "@/lib/initial-analysis";
import type { ScanPosition } from "@/lib/screenshot-scanner/scan";
import { replaceReviewedRackLetter } from "@/lib/rack-review";

const coordinates = Array.from({ length: 225 }, (_, i) => `${String.fromCharCode(65 + i % 15)}${Math.floor(i / 15) + 1}`);

export default function AnalyzerReview() {
  const navigate = useNavigate();
  const [scan] = useState(getScan);
  const [file] = useState(getSelectedScreenshot);
  const preview = useObjectUrl(file);
  const [position, setPosition] = useState<ScanPosition | null>(scan?.position ?? null);
  const [flags, setFlags] = useState(() => [...new Set(scan?.flags.map((flag) => flag.location) ?? [])]);
  const [selected, setSelected] = useState(() => scan?.flags.find((flag) => !flag.location.startsWith("rack-"))?.location ?? "H8");
  const [letter, setLetter] = useState(() => scan?.position.board[selected] ?? "");
  const [blank, setBlank] = useState(() => Boolean(scan?.position.wildcards[selected]));
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const flagged = useMemo(() => new Set(flags), [flags]);

  useEffect(() => {
    if (!scan) navigate("/analyzer/upload", { replace: true });
    mounted.current = true;
    return () => { mounted.current = false; releaseScreenshot(); setScan(null); };
  }, [navigate, scan]);

  function selectSquare(coordinate: string) {
    if (!position) return;
    setSelected(coordinate);
    setLetter(position.board[coordinate] ?? "");
    setBlank(Boolean(position.wildcards[coordinate]));
  }

  function saveSquare(clear = false) {
    if (!position) return;
    if (!clear && !/^[A-Z]$/.test(letter)) { setError("Enter one letter A–Z, or clear the square."); return; }
    const board = { ...position.board };
    const wildcards = { ...position.wildcards };
    if (clear) { delete board[selected]; delete wildcards[selected]; }
    else {
      board[selected] = letter;
      if (blank) wildcards[selected] = letter;
      else delete wildcards[selected];
    }
    setPosition({ ...position, board, wildcards });
    if (clear) { setLetter(""); setBlank(false); }
    setFlags((current) => current.filter((location) => location !== selected));
    setConfirmed(false);
    setError("");
  }

  function confirmRackSuggestion(location: string, letter: string) {
    if (!position) return;
    const rack = replaceReviewedRackLetter(position.rack, location, letter);
    if (rack === null) return;
    setPosition({ ...position, rack });
    setFlags(current => current.filter(flag => flag !== location));
    setConfirmed(false);
    setError("");
  }

  async function analyze() {
    if (!position || flags.length || !confirmed) return;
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

  const draftChanged = Boolean(position && (
    letter !== (position.board[selected] ?? "") ||
    blank !== Boolean(position.wildcards[selected])
  ));

  function saveJson() {
    if (!position || flags.length || !confirmed || draftChanged) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(position, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "scrabble-position.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!position) return null;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Screenshot analysis" title="Review the board" description="Check the detected tiles against your screenshot before analysis." />
      {preview && <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer font-medium">View original screenshot</summary>
        <img src={preview} alt="Original Scrabble screenshot" className="mx-auto mt-3 max-h-96 max-w-full object-contain" />
      </details>}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-3 md:p-6">
        <p className="text-sm text-muted-foreground">Select a square to edit it. Orange outlines need confirmation.</p>
        <div className="grid grid-cols-[1.1rem_repeat(15,minmax(0,1fr))] gap-px" aria-label="Detected board">
          <span />
          {Array.from({ length: 15 }, (_, col) => <span key={col} className="text-center text-[10px] text-muted-foreground">{String.fromCharCode(65 + col)}</span>)}
          {coordinates.map((coordinate, index) => <Fragment key={coordinate}>
            {index % 15 === 0 && <span className="self-center text-center text-[10px] text-muted-foreground">{Math.floor(index / 15) + 1}</span>}
            <button data-action-id="scan-square" type="button"
            aria-label={`${coordinate}: ${position.board[coordinate] ?? "empty"}${position.wildcards[coordinate] ? ", wildcard" : ""}`}
            aria-pressed={selected === coordinate}
            onClick={() => selectSquare(coordinate)}
            className={`aspect-square min-w-0 rounded-sm text-[clamp(8px,2.4vw,16px)] font-bold ${selected === coordinate ? "ring-2 ring-primary z-10" : ""} ${flagged.has(coordinate) ? "outline outline-1 outline-orange-500" : ""} ${position.board[coordinate] ? "bg-amber-200 text-slate-900" : "bg-muted text-muted-foreground"}`}>
            <span className={position.wildcards[coordinate] ? "text-blue-600" : ""}>{position.board[coordinate] ?? ""}</span>
          </button></Fragment>)}
        </div>
        <div className="space-y-2">
          <label htmlFor="review-rack" className="block font-medium">Rack, left to right</label>
          <input id="review-rack" value={position.rack} maxLength={7} onChange={(event) => {
            setPosition({ ...position, rack: event.target.value.toUpperCase().replace(/[^A-Z?]/g, "") });
            setConfirmed(false);
          }} className="rounded border border-input bg-background p-2 font-mono uppercase" />
          <p className="text-sm text-muted-foreground">Use ? for an unassigned blank.</p>
          {scan?.flags.filter(flag => flags.includes(flag.location) && flag.location.startsWith("rack-") && flag.alternatives?.length).map(flag => {
            const index = Number(flag.location.slice(5)) - 1;
            if (index < 0 || index >= position.rack.length) return null;
            return <div key={flag.location} className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Check rack tile {index + 1}</span>
              {flag.alternatives?.map(letter => <button key={letter} type="button" data-action-id="scan-rack-suggestion"
                aria-label={`Confirm rack tile ${index + 1} as ${letter}`}
                className="rounded border border-orange-500 px-3 py-1 text-sm"
                onClick={() => confirmRackSuggestion(flag.location, letter)}>{letter}</button>)}
            </div>;
          })}
          {flags.some((flag) => flag.startsWith("rack-")) && <button data-action-id="scan-confirm-rack" type="button" className="rounded border border-border px-3 py-2 text-sm" onClick={() => {
            if (!/^[A-Z?]{1,7}$/.test(position.rack)) { setError("Check the rack first."); return; }
            setFlags((current) => current.filter((flag) => !flag.startsWith("rack-"))); setError("");
          }}>Confirm rack</button>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <strong>{selected}</strong>
          <input aria-label="Selected square letter" value={letter} maxLength={1} onChange={(event) => { setLetter(event.target.value.toUpperCase().replace(/[^A-Z]/g, "")); setConfirmed(false); }} className="w-14 rounded border border-input bg-background p-2 text-center" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={blank} onChange={(event) => { setBlank(event.target.checked); setConfirmed(false); }} /> Wildcard</label>
          <button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground" data-action-id="scan-save-square" onClick={() => saveSquare()}>Save square</button>
          <button type="button" className="rounded border border-border px-3 py-2" data-action-id="scan-clear-square" onClick={() => saveSquare(true)}>Clear square</button>
        </div>
        {flags.length > 0 && <div className="flex flex-wrap gap-2">
          <span className="w-full text-sm font-medium">Review remaining</span>
          {flags.map((flag) => <button key={flag} type="button" className="rounded border border-orange-500 px-2 py-1 text-sm" onClick={() => {
            if (flag.startsWith("rack-")) document.getElementById("review-rack")?.focus();
            else selectSquare(flag);
          }}>{flag}</button>)}
        </div>}
        {draftChanged && <p className="text-sm text-muted-foreground">Save or clear the selected square before confirming.</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={draftChanged} onChange={(event) => setConfirmed(event.target.checked)} /> I checked the board, rack and wildcards against the screenshot.</label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy || flags.length > 0 || !confirmed || draftChanged} data-action-id="scan-analyze" onClick={() => void analyze()} className="rounded bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">{busy ? "Analyzing…" : "Analyze moves"}</button>
          <button type="button" disabled={busy || flags.length > 0 || !confirmed || draftChanged} data-action-id="scan-save-json" onClick={saveJson} className="rounded border border-border px-4 py-2 disabled:opacity-50">Save JSON</button>
          <button type="button" disabled={busy} data-action-id="scan-reselect" onClick={() => navigate("/analyzer/upload")} className="rounded border border-border px-4 py-2">Choose another screenshot</button>
        </div>
      </section>
      {scan && <details className="rounded-xl border border-border p-3 text-sm" data-action-id="scan-diagnostics">
        <summary className="cursor-pointer font-medium">Scan diagnostics</summary>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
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
