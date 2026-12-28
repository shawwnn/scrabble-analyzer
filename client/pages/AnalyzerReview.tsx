import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, ScanLine } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import PageHeader from "@/components/PageHeader";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsTablet } from "@/hooks/use-tablet";
import {
  Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle,
} from "@/components/ui/drawer";
import { getSelectedScreenshot, releaseScreenshot, setAnalysisResult } from "@/lib/analyzer-upload-store";
import { getScan, setScan } from "@/lib/screenshot-scanner/session";
import { positionToRequest } from "@/lib/screenshot-scanner/browser";
import { initialAnalysis, loadInitialAnalysis } from "@/lib/initial-analysis";
import type { ScanPosition } from "@/lib/screenshot-scanner/scan";
import { replaceReviewedRackLetter } from "@/lib/rack-review";
import {
  nextScreenshotReviewLocation, screenshotRackEditFlags, screenshotReviewChecks,
  screenshotReviewLocations, screenshotTileInventory,
} from "@/lib/screenshot-review";
import { screenshotManualTransfer } from "@/lib/screenshot-manual-transfer";
import { saveScreenshotReference, screenshotReferenceData, newScreenshotReferenceId } from "@/lib/screenshot-reference";
import { parseCoordinate } from "@shared/coordinates";
import { tilePoints } from "@shared/tiles";

function boardKey(coordinate: string) {
  const parsed = parseCoordinate(coordinate);
  return parsed ? `${parsed.row},${parsed.col}` : "";
}

function withSquare(position: ScanPosition, coordinate: string, letter: string, blank: boolean, clear = false): ScanPosition {
  const next = { ...position, board: { ...position.board }, wildcards: { ...position.wildcards } };
  if (clear) { delete next.board[coordinate]; delete next.wildcards[coordinate]; }
  else {
    next.board[coordinate] = letter;
    if (blank) next.wildcards[coordinate] = letter;
    else delete next.wildcards[coordinate];
  }
  return next;
}

export default function AnalyzerReview() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [scan] = useState(getScan);
  const [file] = useState(getSelectedScreenshot);
  const preview = useObjectUrl(file);
  const isMobile = useIsMobile(1024);
  const isTablet = useIsTablet();
  const useSquareDrawer = isMobile || isTablet;
  const [position, setPosition] = useState<ScanPosition | null>(scan?.position ?? null);
  const [flags, setFlags] = useState(() => [...new Set(scan?.flags.map(flag => flag.location) ?? [])]);
  const [selected, setSelected] = useState(() => scan?.flags.find(flag => !flag.location.startsWith("rack-"))?.location ?? "H8");
  const [letter, setLetter] = useState(() => scan?.position.board[selected] ?? "");
  const [blank, setBlank] = useState(() => Boolean(scan?.position.wildcards[selected]));
  const [confirmed, setConfirmed] = useState(false);
  const [squareEditorOpen, setSquareEditorOpen] = useState(false);
  const lastReviewLocation = useRef<string | null>(null);
  const editorReturnFocus = useRef<HTMLElement | null>(null);
  const rackInput = useRef<HTMLInputElement>(null);
  const focusRackAfterClose = useRef(false);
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
  const previewPosition = useMemo(() => position && draftChanged && /^[A-Z]$/.test(letter)
    ? withSquare(position, selected, letter, blank) : position, [position, draftChanged, selected, letter, blank]);
  const inventory = useMemo(() => previewPosition ? screenshotTileInventory(previewPosition) : null, [previewPosition]);
  const reviewLocations = useMemo(() => previewPosition
    ? screenshotReviewLocations(previewPosition, flags) : [], [previewPosition, flags]);
  const canExport = Boolean(checks?.complete && inventory?.valid && confirmed && !draftChanged && !busy);
  const board = useMemo(() => Object.fromEntries(Object.entries(previewPosition?.board ?? {}).map(([coordinate, value]) => [
    boardKey(coordinate),
    { letter: value, points: previewPosition?.wildcards[coordinate] ? 0 : tilePoints[value], ...(previewPosition?.wildcards[coordinate] ? { wildcard: true } : {}) },
  ])), [previewPosition]);
  const flaggedKeys = useMemo(() => {
    const excess = new Set(inventory?.excess.map(item => item.letter));
    const overCount = Object.entries(previewPosition?.board ?? {})
      .filter(([coordinate, value]) => excess.has(previewPosition?.wildcards[coordinate] ? "?" : value))
      .map(([coordinate]) => coordinate);
    return new Set([...flags.filter(flag => !flag.startsWith("rack-")), ...overCount].map(boardKey).filter(Boolean));
  }, [flags, inventory, previewPosition]);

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
    return withSquare(position, selected, letter, blank, clear);
  }

  function commitSquare(next: ScanPosition) {
    setPosition(next);
    invalidate();
  }

  function selectSquare(coordinate: string) {
    if (!position) return false;
    let next = position;
    if (coordinate !== selected && draftChanged) {
      next = updatedSquare();
      if (!next) return false;
      commitSquare(next);
    }
    setSelected(coordinate);
    if (coordinate !== selected) {
      setLetter(next.board[coordinate] ?? "");
      setBlank(Boolean(next.wildcards[coordinate]));
    }
    lastReviewLocation.current = coordinate;
    setError("");
    if (useSquareDrawer && !squareEditorOpen) {
      editorReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setSquareEditorOpen(true);
    }
    return true;
  }

  function closeSquareEditor() {
    if (draftChanged && position) {
      if (/^[A-Z]$/.test(letter)) commitSquare(withSquare(position, selected, letter, blank));
      else {
        setLetter(position.board[selected] ?? "");
        setBlank(Boolean(position.wildcards[selected]));
      }
    }
    setSquareEditorOpen(false);
  }

  function nextTile() {
    const location = nextScreenshotReviewLocation(reviewLocations, lastReviewLocation.current);
    if (!location) return;
    if (location.startsWith("rack-")) {
      if (draftChanged) {
        const next = updatedSquare();
        if (!next) return;
        commitSquare(next);
      }
      lastReviewLocation.current = location;
      if (squareEditorOpen) {
        focusRackAfterClose.current = true;
        setSquareEditorOpen(false);
      } else focusRack();
    } else {
      selectSquare(location);
    }
  }

  function focusRack() {
    rackInput.current?.focus();
    rackInput.current?.scrollIntoView({ block: "center" });
  }

  function clearSquare(clear = false) {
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
    invalidate();
  }

  function saveAllCorrections() {
    if (!position) return;
    const next = draftChanged ? updatedSquare() : position;
    if (!next) return;
    const validation = screenshotReviewChecks(next, []);
    if (!validation.complete) {
      setError("Check the board letters, wildcards and rack before saving.");
      return;
    }
    if (!screenshotTileInventory(next).valid) {
      setError("Correct the tile counts before saving.");
      return;
    }
    setPosition(next);
    setFlags([]);
    setConfirmed(true);
    setError("");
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

  if (!position || !checks || !inventory) return null;
  return (
    <div className={`space-y-6 ${useSquareDrawer && !confirmed ? "pb-24" : ""}`}>
      {transferring && <div role="status" aria-live="polite" className="fixed inset-0 z-50 grid place-items-center bg-background/80">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow">
          <span aria-hidden="true" className="h-5 w-5 rounded-full border-2 border-muted border-t-primary motion-safe:animate-spin" />
          <span className="font-medium">Opening Manual Board…</span>
        </div>
      </div>}
      <PageHeader eyebrow="Screenshot analysis" title="Review the board" description="Compare the board and rack with your screenshot, then save all corrections." />
      <section className="space-y-4 rounded-2xl border border-border bg-card p-3 md:p-6">
        <fieldset disabled={savingReference || transferring || busy} className="min-w-0 space-y-4">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <div className="min-w-0 space-y-3">
            {preview && <details className="rounded-xl border border-border p-3 lg:hidden" data-action-id="scan-preview">
              <summary className="cursor-pointer font-medium">
                <ScanLine aria-hidden="true" className="mr-2 inline h-4 w-4" />View original screenshot
              </summary>
              <img src={preview} alt="Original Scrabble screenshot" className="mx-auto mt-3 max-h-[50dvh] max-w-full object-contain" />
            </details>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">Tap a square to edit. Orange marks tiles to check.</p>
              {reviewLocations.length > 0 && <button type="button" data-action-id="scan-next-tile" onClick={nextTile}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                Next tile <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>}
            </div>
            <ScrabbleBoard board={board} reviewSelectedKey={boardKey(selected)} reviewFlaggedKeys={flaggedKeys}
              onCellClick={(row, col) => selectSquare(`${String.fromCharCode(65 + col)}${row + 1}`)} />
            <div className="space-y-2">
              <label htmlFor="review-rack" className="block font-medium">Rack, left to right</label>
              <input ref={rackInput} id="review-rack" value={position.rack} maxLength={7} onChange={event => {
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
                    aria-label={`Set rack tile ${index + 1} to ${value}`}
                    className="rounded border border-orange-500 px-3 py-2 text-sm"
                    onClick={() => confirmRackSuggestion(flag.location, value)}>{value}</button>)}
                </div>;
              })}
            </div>
          </div>
          {preview && <div className="min-w-0">
            <div className="hidden rounded-xl border border-border p-3 lg:block">
              <p className="font-medium">Original screenshot</p>
              <img src={preview} alt="Original Scrabble screenshot" className="mx-auto mt-3 max-h-[70vh] max-w-full object-contain" />
            </div>
          </div>}
        </div>
        {!useSquareDrawer && <div className="flex flex-wrap items-center gap-3">
          <strong>{selected}</strong>
          <input aria-label="Selected square letter" value={letter} maxLength={1} onChange={event => {
            setLetter(event.target.value.toUpperCase().replace(/[^A-Z]/g, "")); invalidate();
          }} className="w-14 rounded border border-input bg-background p-2 text-center" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={blank} onChange={event => { setBlank(event.target.checked); invalidate(); }} /> Wildcard</label>
          <button type="button" className="rounded border border-border px-3 py-2" data-action-id="scan-clear-square" onClick={() => clearSquare(true)}>Clear square</button>
          {draftChanged && <button type="button" data-action-id="scan-discard-square" className="rounded border border-border px-3 py-2" onClick={() => {
            setLetter(position.board[selected] ?? ""); setBlank(Boolean(position.wildcards[selected])); invalidate();
          }}>Discard edit</button>}
        </div>}
        {flags.length > 0 && <p className="text-sm text-muted-foreground">
          Tiles to check · {flags.map(flag => flag === "rack-review" ? "rack" : flag.startsWith("rack-") ? `rack tile ${flag.slice(5)}` : flag).join(", ")}.
        </p>}
        <div className="space-y-4 rounded-xl border border-border bg-background/50 p-3 md:p-4">
        <div aria-live="polite" className="space-y-1 text-sm">
          <p className="font-medium">{inventory.total} of 100 tiles on the board and rack</p>
          <p className="text-muted-foreground">The remaining tiles may be in the bag or on the opponent’s rack.</p>
        </div>
        {!inventory.valid && <div role="alert" className="rounded-lg border border-orange-500/60 bg-orange-500/10 p-3 text-sm">
          <p className="font-semibold">Tile count needs correction</p>
          {inventory.total > 100 && <p>There are more than 100 tiles on the board and rack.</p>}
          {inventory.excess.map(item => <p key={item.letter}>
            {item.letter === "?" ? "Blanks" : item.letter} · {item.count} detected, maximum {item.maximum}
          </p>)}
          <p className="mt-1">Check the highlighted letters and wildcard settings against the screenshot.</p>
        </div>}
        <p className="text-sm text-muted-foreground">Saving confirms that you checked the board, rack and wildcards against the screenshot.</p>
        <div className={useSquareDrawer && !confirmed
          ? "fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-lg"
          : "space-y-2"}>
          {error && <p role="alert" className="mb-2 text-sm text-destructive">{error}</p>}
          <button type="button" data-action-id="scan-save-all" onClick={saveAllCorrections}
            disabled={confirmed && !draftChanged}
            className="min-h-[48px] w-full rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 md:w-auto">
            {confirmed && !draftChanged ? "Corrections saved" : "Save all corrections"}
          </button>
        </div>
        <button type="button" disabled={!canExport} data-action-id="scan-transfer-manual" onClick={transferToManual}
          className="min-h-[48px] w-full rounded-lg border border-border px-5 py-3 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 md:w-auto">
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
        <Drawer open={useSquareDrawer && squareEditorOpen} onOpenChange={open => {
          if (!open) closeSquareEditor();
        }} shouldScaleBackground={false}>
          <DrawerContent standard className="px-4" onCloseAutoFocus={event => {
            event.preventDefault();
            if (focusRackAfterClose.current) {
              focusRackAfterClose.current = false;
              focusRack();
            } else editorReturnFocus.current?.focus();
          }}>
            <DrawerHeader className="shrink-0 px-0 pb-3 pt-0 text-left">
              <DrawerTitle>Edit square {selected}</DrawerTitle>
              <DrawerDescription>Choose a letter or clear the square. Changes stay in the review.</DrawerDescription>
            </DrawerHeader>
            <div data-vaul-no-drag="" className="min-h-0 space-y-3 overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <div className="grid grid-cols-7 gap-1.5" aria-label="Choose a letter">
                {Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", value => <button key={value} type="button"
                  data-action-id="scan-letter-choice" aria-pressed={letter === value} onClick={() => { setLetter(value); invalidate(); }}
                  className={`min-h-11 rounded-lg border font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${letter === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>
                  {value}
                </button>)}
              </div>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={blank} onChange={event => { setBlank(event.target.checked); invalidate(); }} /> Wildcard
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" data-action-id="scan-clear-square" onClick={() => { clearSquare(true); setSquareEditorOpen(false); }}
                  className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium">Clear square</button>
                {reviewLocations.length > 0 && <button type="button" data-action-id="scan-next-tile" onClick={nextTile}
                  className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium">Next tile</button>}
                <button type="button" data-action-id="scan-close-editor" onClick={closeSquareEditor}
                  className="min-h-11 flex-1 rounded-lg bg-primary px-4 font-semibold text-primary-foreground">Back to board</button>
              </div>
            </div>
          </DrawerContent>
        </Drawer>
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
