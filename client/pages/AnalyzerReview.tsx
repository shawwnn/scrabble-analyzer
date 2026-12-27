import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import PageHeader from "@/components/PageHeader";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { getSelectedScreenshot, releaseScreenshot, setAnalysisResult } from "@/lib/analyzer-upload-store";
import { getScan, setScan } from "@/lib/screenshot-scanner/session";
import { positionToRequest } from "@/lib/screenshot-scanner/browser";
import { initialAnalysis, loadInitialAnalysis } from "@/lib/initial-analysis";
import type { ScanPosition } from "@/lib/screenshot-scanner/scan";
import { replaceReviewedRackLetter } from "@/lib/rack-review";
import { screenshotRackEditFlags, screenshotReviewChecks } from "@/lib/screenshot-review";
import { screenshotManualTransfer } from "@/lib/screenshot-manual-transfer";
import { saveScreenshotReference, screenshotReferenceData, newScreenshotReferenceId } from "@/lib/screenshot-reference";
import { parseCoordinate } from "@shared/coordinates";
import { tilePoints } from "@shared/tiles";

function boardKey(coordinate: string) {
  const parsed = parseCoordinate(coordinate);
  return parsed ? `${parsed.row},${parsed.col}` : "";
}

export default function AnalyzerReview() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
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
  const [transferring, setTransferring] = useState(false);
  const transferFrame = useRef<number | null>(null);
  const [referenceTitle, setReferenceTitle] = useState<string | null>(null);
  const [savingReference, setSavingReference] = useState(false);
  const [referenceError, setReferenceError] = useState("");
  const [savedReference, setSavedReference] = useState<{ id: string; title: string } | null>(null);
  const referenceAttempt = useRef<{ key: string; id: string } | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    if (!scan) navigate("/analyzer/upload", { replace: true });
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (transferFrame.current !== null) cancelAnimationFrame(transferFrame.current);
      releaseScreenshot();
      setScan(null);
    };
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
    setError("");
    setSavedReference(null);
    setReferenceError("");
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

  async function saveReference() {
    if (!position || !canExport || !user || savingReference || savedReference) return;
    const data = screenshotReferenceData(position, referenceTitle ?? position.rack);
    const key = JSON.stringify(data);
    if (referenceAttempt.current?.key !== key) {
      referenceAttempt.current = { key, id: newScreenshotReferenceId(data.title) };
    }
    const id = referenceAttempt.current.id;
    setSavingReference(true);
    setReferenceError("");
    try {
      await saveScreenshotReference(id, data);
      if (mounted.current) setSavedReference({ id, title: data.title });
    } catch (reason) {
      if (mounted.current) setReferenceError(reason instanceof TypeError
        ? "The save could not be confirmed. Retry to check the same reference."
        : reason instanceof Error ? reason.message : "The reference could not be saved. Please try again.");
    } finally { if (mounted.current) setSavingReference(false); }
  }

  function transferToManual() {
    if (!position || !canExport || transferring) return;
    try {
      const state = screenshotManualTransfer(position);
      setTransferring(true);
      // Allow the opening indicator to paint before switching routes.
      transferFrame.current = requestAnimationFrame(() => {
        transferFrame.current = requestAnimationFrame(() => {
          transferFrame.current = null;
          navigate("/analyzer/manual", { replace: true, state });
        });
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The position could not be transferred.");
    }
  }

  if (!position || !checks) return null;
  return (
    <div className="space-y-6">
      {transferring && <div role="status" aria-live="polite" className="fixed inset-0 z-50 grid place-items-center bg-background/80">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow">
          <span aria-hidden="true" className="h-5 w-5 rounded-full border-2 border-muted border-t-primary motion-safe:animate-spin" />
          <span className="font-medium">Opening Manual Board…</span>
        </div>
      </div>}
      <PageHeader eyebrow="Screenshot analysis" title="Review the board" description="Check the detected tiles against your screenshot before transferring, saving or analyzing." />
      <section className="space-y-4 rounded-2xl border border-border bg-card p-3 md:p-6">
        <fieldset disabled={busy || savingReference || transferring} className="min-w-0 space-y-4">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <div className="min-w-0 space-y-3">
            <p className="text-sm text-muted-foreground">Select a square to edit it. Orange outlines need review.</p>
            <ScrabbleBoard board={board} reviewSelectedKey={boardKey(selected)} reviewFlaggedKeys={flaggedKeys}
              onCellClick={(row, col) => selectSquare(`${String.fromCharCode(65 + col)}${row + 1}`)} />
            <div className="space-y-2">
              <label htmlFor="review-rack" className="block font-medium">Rack, left to right</label>
              <input id="review-rack" value={position.rack} maxLength={7} onChange={event => {
                setPosition({ ...position, rack: event.target.value.toUpperCase().replace(/[^A-Z?]/g, "") });
                setFlags(screenshotRackEditFlags);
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
          }}>{flag === "rack-review" ? "Check rack" : flag}</button>)}
        </div>}
        <div className="space-y-4 rounded-xl border border-border bg-background/50 p-3 md:p-4">
        <div aria-live="polite" className="space-y-1 text-sm">
          <p>Board · {checks.boardPassed}/{checks.boardTotal} passed</p>
          <p>Rack · {checks.rackPassed}/{checks.rackTotal} passed</p>
          <p className="text-muted-foreground">Counts cover detected tiles. Compare every tile with the screenshot to catch missed or misread letters.</p>
        </div>
        {draftChanged && <p className="text-sm text-muted-foreground">Save, clear or discard the selected edit before confirming.</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={!checks.complete || draftChanged || busy}
          onChange={event => { setConfirmed(event.target.checked); }} />
          I checked the board, rack and wildcards against the screenshot.
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <button type="button" disabled={!canExport} data-action-id="scan-transfer-manual" onClick={transferToManual}
          className="min-h-[48px] w-full rounded-lg bg-primary px-5 py-3 text-base font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 md:w-auto">
          Transfer to Manual Board
        </button>
        <div className="space-y-3 border-t border-border pt-3">
        <div className="space-y-1">
          <label htmlFor="reference-title" className="block text-sm font-medium">Reference name</label>
          <input id="reference-title" maxLength={80} value={referenceTitle ?? position.rack} placeholder={position.rack}
            onChange={event => { setReferenceTitle(event.target.value); setSavedReference(null); setReferenceError(""); }}
            className="w-full rounded border border-input bg-background p-2 md:max-w-sm" />
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!canExport} data-action-id="scan-analyze" onClick={() => void analyze()} className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium disabled:opacity-50">{busy ? "Analyzing…" : "Analyze moves"}</button>
          <button type="button" disabled={!canExport || !user || authLoading || Boolean(savedReference)} data-action-id="scan-save-reference"
            onClick={() => void saveReference()} className="min-h-11 rounded border border-border px-3 py-2 disabled:opacity-50">
            {savingReference ? "Saving…" : "Save to Single-Turn References"}
          </button>
          <button type="button" disabled={busy} data-action-id="scan-reselect" onClick={() => navigate("/analyzer/upload")} className="min-h-11 rounded-lg px-4 py-2 text-sm text-muted-foreground">Choose another screenshot</button>
        </div>
        </div>
        {!authLoading && !user && <p className="text-sm text-muted-foreground">Sign in as the owner to save a reference.</p>}
        {referenceError && <p role="alert" className="text-sm text-destructive">{referenceError}</p>}
        {savedReference && <div role="status" className="space-y-1 text-sm">
          <p className="font-medium">Saved to Single-Turn References · {savedReference.title}</p>
          <Link className="inline-block text-primary underline" to={`/analyzer/references/single-turn?fixture=${encodeURIComponent(savedReference.id)}`}>Open reference</Link>
          <p className="text-muted-foreground">The reference is saved as unreviewed.</p>
        </div>}
        </div>
        </fieldset>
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
