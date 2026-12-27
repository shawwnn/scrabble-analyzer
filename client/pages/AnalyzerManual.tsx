import { useHookDetector } from "@/hooks/useHookDetector";
import { HookDetectorSelection, HookDetectorSurface, HookDetectorTrigger } from "@/components/analyzer/HookDetector";
import { boardToAnalysisInput } from "@/lib/analysis-input";
import { useBoardHints } from "@/hooks/useBoardHints";
import { manualHintPosition, markRackDraft } from "@/lib/manual-hint-position";
import { analysisPositionKey } from "@/lib/shared-analysis-cache";
import { initialAnalysis, loadInitialAnalysis } from "@/lib/initial-analysis";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Anchor,
  ArrowLeft,
  Clipboard,
  FolderOpen,
  Hand,
  Keyboard,
  LoaderCircle,
  PackageOpen,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Telescope,
} from "lucide-react";
import BlankTileDialog from "@/components/BlankTileDialog";
import DictionaryWarningDialog from "@/components/DictionaryWarningDialog";
import KeyboardTileStatus from "@/components/KeyboardTileStatus";
import MobileBoardActionBar, {
  type MobileBoardActionGroup,
} from "@/components/MobileBoardActionBar";
import MobileTilePicker from "@/components/MobileTilePicker";
import ManualTileBagSurface from "@/components/analyzer/ManualTileBagSurface";
import RackInputTiles from "@/components/RackInputTiles";
import PlacementCycler from "@/components/PlacementCycler";
import AnalysisSuggestions, {
  getAnalysisComparisons,
  getAnalysisWarnings,
} from "@/components/analyzer/AnalysisSuggestions";
import ForesightPanel from "@/components/analyzer/ForesightPanel";
import DefensiveForesightPanel from "@/components/analyzer/DefensiveForesightPanel";
import TileBagIcon from "@/components/game/TileBagIcon";
import ForesightModeSelector from "@/components/analyzer/ForesightModeSelector";
import {
  isForesightBusy,
  type ForesightPanelStage,
} from "@/components/analyzer/foresight-panel-model";
import { useManualAnalysis } from "@/hooks/useManualAnalysis";
import { useExpandedForesight } from "@/hooks/useExpandedForesight";
import { useForesightModes } from "@/hooks/useSequentialForesightQueue";
import { useHasCoarsePointer, useIsMobile } from "@/hooks/use-mobile";
import { useIsTablet } from "@/hooks/use-tablet";
import { loadWordPlacements } from "@/lib/analyzer-analysis";
import { manualPreviewPosition } from "@/lib/manual-analysis";
import type { BoardTile } from "@/lib/game-data";
import type { SuggestionSelection } from "@/lib/suggestion-groups";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import { useBoardEditor } from "@/hooks/useBoardEditor";
import { useAnalyzerWarmup } from "@/hooks/useAnalyzerWarmup";
import { boardDictionaryIssues } from "@/lib/analyze-api";
import { requestSharedAnalysis } from "@/lib/shared-analysis-cache";
import {
  requestDefensiveForesight,
  foresightStreamFailureResult,
  requestForesight,
} from "@/lib/foresight-api";
import type { ForesightQueueJob } from "@/lib/sequential-foresight-queue";
import { createManualForesightTileState } from "@/lib/foresight-tile-state";
import { createDefensiveForesightRequest } from "@/lib/defensive-foresight-request";
import { defensiveForesightEnabled } from "@/lib/foresight-feature-flags";
import {
  getForesightEligibility,
  isForesightEligible,
} from "@/lib/foresight-eligibility";
import { fixtureToBoard, type AnalyzerFixture } from "@/lib/analyzer-fixture";
import { setAnalysisResult } from "@/lib/analyzer-upload-store";
import { normalizeRack } from "@/lib/rack";
import { buildManualTileInventory } from "@/lib/manual-tile-inventory";
import { tilePoints } from "@shared/tiles";
import type { ForesightResponse } from "@shared/foresight";
import type { DefensiveForesightResponse } from "@shared/foresight-defensive-contract";
import type { AnalyzeResponse, Move } from "@shared/api";
import JsonBoardLoader from "@/components/analyzer/JsonBoardLoader";
import AnalyzerActionButtons from "@/components/analyzer/AnalyzerActionButtons";
import RackTileRow from "@/components/RackTileRow";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type FixtureListResponse = {
  fixtures: string[];
  reviewed?: Record<string, boolean>;
};
type FixtureResponse = { name: string; fixture: AnalyzerFixture };
type ManualRestoreState = {
  board?: Array<{ row: number; col: number; letter: string; blank?: boolean }>;
  rack?: string;
  source?: "screenshot";
};

const MANUAL_PULL_REFRESH_THRESHOLD = 72;
const MANUAL_PULL_REFRESH_MAX = 112;
const MANUAL_PULL_REFRESH_START_SLOP = 4;
const MANUAL_PULL_REFRESH_START_ZONE = 0.5;

type ManualPullRefreshState = "idle" | "pulling" | "ready" | "refreshing";

function isPullRefreshInteractiveTarget(
  target: EventTarget | null,
  allowBoardCells: boolean,
): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-manual-pull-refresh-header='true']")) {
    return false;
  }
  if (allowBoardCells && target.closest("[data-board-cell='true']")) {
    return false;
  }
  return Boolean(
    target.closest(
      "button, a, input, textarea, select, [contenteditable='true']",
    ),
  );
}

function getDocumentScrollTop(): number {
  return document.scrollingElement?.scrollTop ?? window.scrollY;
}

function isPullRefreshStartZone(touch: Touch): boolean {
  return touch.clientY <= window.innerHeight * MANUAL_PULL_REFRESH_START_ZONE;
}

type SelectedForesightPreview = {
  data: AnalyzeResponse;
  move: Move;
  sourcePosition: string;
};

export default function AnalyzerManual() {
  const location = useLocation();
  const navigate = useNavigate();
  const editor = useBoardEditor(false, markRackDraft);
  const analysis = useManualAnalysis(editor.board, editor.rack);
  const hookDetector = useHookDetector(boardToAnalysisInput(editor.board));
  const foresightPositionRef = useRef(analysis.position);
  const belowDesktop = useIsMobile(1024);
  const isTablet = useIsTablet();
  const isCompact = belowDesktop || isTablet;
  const hasCoarsePointer = useHasCoarsePointer();
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [foresightOpen, setForesightOpen] = useState(false);
  const [foresightMode, setForesightMode] = useState<"offensive" | "defensive">(
    "offensive",
  );
  const [selectedForesightPreview, setSelectedForesightPreview] =
    useState<SelectedForesightPreview | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const returnToPreview = useRef(false);
  const { data, preview } = analysis;
  const projected = useMemo(() => {
    if (selectedForesightPreview) {
      return manualPreviewPosition(
        selectedForesightPreview.data,
        selectedForesightPreview.move,
      );
    }
    return data && preview ? manualPreviewPosition(data, preview.move) : null;
  }, [data, preview?.move, selectedForesightPreview]);
  const displayedPreviewMove =
    selectedForesightPreview?.move ?? preview?.move ?? null;
  const hasDisplayedPreview = Boolean(displayedPreviewMove);
  const selectedPreviewIsStale = Boolean(
    selectedForesightPreview &&
      selectedForesightPreview.sourcePosition !== analysis.position,
  );
  const rackValue = projected?.rack ?? editor.rack;
  const manualInventory = useMemo(
    () => buildManualTileInventory(editor.board, editor.rack),
    [editor.board, editor.rack],
  );
  const foresightTileState = useMemo(
    () => createManualForesightTileState(editor.board, editor.rack),
    [editor.board, editor.rack],
  );
  const foresightPositionKey = JSON.stringify({
    position: analysis.position,
    bag: foresightTileState.remainingTiles.map((tile) => tile.letter).sort(),
  });
  const { queue: foresightQueue, snapshot: foresightQueueSnapshot } =
    useForesightModes(foresightPositionKey);
  const hasRack = Boolean(normalizeRack(editor.rack));
  const hasBoardTiles = Object.keys(editor.board).length > 0;
  const canDragBoard = !hasDisplayedPreview && !hasCoarsePointer;
  const analyses = useMemo(
    () => (data ? getAnalysisComparisons(data) : []),
    [data],
  );
  const dictionaryWarnings = useMemo(
    () => getAnalysisWarnings(analyses),
    [analyses],
  );
  const previewTiles = displayedPreviewMove?.tiles;
  const original = selectedPreviewIsStale
    ? null
    : manualHintPosition(editor.board, editor.rack, false, previewTiles);
  const challengeKey = original ? analysisPositionKey(original.turn, original.request) : "";
  const [overrideKey, setOverrideKey] = useState("");
  useEffect(() => setOverrideKey(""), [challengeKey]);
  const challenge = original && challengeKey === overrideKey
    ? manualHintPosition(editor.board, editor.rack, true, previewTiles)
    : original;
  const hints = useBoardHints("manual", challenge, 1024, setOverrideKey);
  const canAnalyzeRack = hasRack || Boolean(challenge);
  useAnalyzerWarmup(canAnalyzeRack);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const foresightEligibility = getForesightEligibility({
    hasAnalyzeResult: Boolean(data),
    analyzing,
  });
  const foresightEligible = isForesightEligible({
    hasAnalyzeResult: Boolean(data),
    analyzing,
  });
  const defensiveForesightEligible =
    defensiveForesightEnabled && foresightEligible && Boolean(preview);
  const foresightBag = foresightTileState.remainingTiles.map(
    (tile) => tile.letter,
  );
  const offensiveForesightRequest = data
    ? {
        scope: "quick" as const,
        allowInvalidBoardWords: Boolean(data.warnings?.length),
        candidates: [...(preview ? [preview.move] : []), ...data.suggestions.slice(0, 5)],
        board: data.board,
        rack: data.rack,
        dictionary: data.dictionary,
        bag: foresightBag,
        maxDrawTiles: 7,
      }
    : null;
  const offensiveForesightJob: ForesightQueueJob | null =
    foresightEligible && offensiveForesightRequest
      ? {
          mode: "offensive",
          positionKey: foresightPositionKey,
          requestKey: JSON.stringify(offensiveForesightRequest),
          execute: async (signal, onProgress, scope) => {
            let partial: ForesightResponse | null = null;
            try {
              return await requestForesight(
                scope ? { ...offensiveForesightRequest, scope } : offensiveForesightRequest,
                (progress) => {
                  partial = progress;
                  onProgress(progress);
                },
                { signal },
              );
            } catch (reason) {
              if (partial) {
                onProgress(foresightStreamFailureResult(partial, reason));
              }
              throw reason;
            }
          },
        }
      : null;
  const defensiveForesightRequest =
    data && preview && defensiveForesightEligible
      ? createDefensiveForesightRequest(data, preview.move, foresightBag)
      : null;
  const defensiveForesightJob: ForesightQueueJob | null =
    defensiveForesightRequest
      ? {
          mode: "defensive",
          positionKey: foresightPositionKey,
          requestKey: JSON.stringify(defensiveForesightRequest),
          execute: (signal) =>
            requestDefensiveForesight(defensiveForesightRequest, { signal }),
        }
      : null;
  const activeForesightState = foresightQueueSnapshot.modes[foresightMode];
  const expanded = useExpandedForesight(offensiveForesightJob);
  const selectedForesightJob =
    foresightMode === "offensive"
      ? offensiveForesightJob
      : defensiveForesightJob;
  const selectedForesightStateMatches =
    activeForesightState.requestKey === selectedForesightJob?.requestKey;
  const foresightStage: ForesightPanelStage = selectedForesightStateMatches
    ? activeForesightState.status
    : "idle";
  const foresightResult =
    foresightQueueSnapshot.modes.offensive.requestKey ===
    offensiveForesightJob?.requestKey
      ? (foresightQueueSnapshot.modes.offensive.result as ForesightResponse | null)
      : null;
  const defensiveForesightResult =
    foresightQueueSnapshot.modes.defensive.requestKey ===
    defensiveForesightJob?.requestKey
      ? (foresightQueueSnapshot.modes.defensive.result as DefensiveForesightResponse | null)
      : null;
  const foresightError = selectedForesightStateMatches
    ? activeForesightState.error
    : null;
  const [fixtureNames, setFixtureNames] = useState<string[]>([]);
  const [fixtureReviewStatus, setFixtureReviewStatus] = useState<
    Record<string, boolean>
  >({});
  const [selectedFixture, setSelectedFixture] = useState("");
  const [fixtureListState, setFixtureListState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [fixtureListAttempt, setFixtureListAttempt] = useState(0);
  const [fixtureError, setFixtureError] = useState("");
  const [loadingFixture, setLoadingFixture] = useState(false);
  const [loadedFixture, setLoadedFixture] = useState("");
  const [dictionaryOverrideIssues, setDictionaryOverrideIssues] = useState<
    string[]
  >([]);
  const [fixtureExpanded, setFixtureExpanded] = useState(false);
  const [tilePickerOpen, setTilePickerOpen] = useState(false);
  const [tileBagOpen, setTileBagOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonDraft, setJsonDraft] = useState("");
  const [fixtureOpen, setFixtureOpen] = useState(false);
  const [rackOpen, setRackOpen] = useState(false);
  const [rackDraft, setRackDraft] = useState("");
  const [confirmation, setConfirmation] = useState<
    "clear" | "refresh" | "fixture" | null
  >(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [pullRefreshState, setPullRefreshState] =
    useState<ManualPullRefreshState>("idle");
  const manualSectionRef = useRef<HTMLElement>(null);
  const pullRefreshTimeoutRef = useRef<number | null>(null);
  const pullRefreshRearmTimeoutRef = useRef<number | null>(null);
  const pullRefreshingRef = useRef(false);
  const hasUnsavedPosition = hasRack || hasBoardTiles || Boolean(jsonDraft);

  const pullRefreshBlocked =
    analysisOpen ||
    foresightOpen ||
    tileBagOpen ||
    tilePickerOpen ||
    keyboardOpen ||
    jsonOpen ||
    fixtureOpen ||
    rackOpen ||
    Boolean(editor.wildcardKey) ||
    dictionaryOverrideIssues.length > 0 ||
    confirmation !== null;

  useEffect(
    () => () => {
      if (pullRefreshTimeoutRef.current !== null) {
        window.clearTimeout(pullRefreshTimeoutRef.current);
      }
      if (pullRefreshRearmTimeoutRef.current !== null) {
        window.clearTimeout(pullRefreshRearmTimeoutRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    // The shell header is inside main. The board drawers are portaled outside
    // it, so touching a drawer or its backdrop cannot start a board refresh.
    const surface = manualSectionRef.current?.closest("main");
    if (!isCompact || !surface || pullRefreshBlocked) return;

    let start: Touch | undefined;
    let distance = 0;

    function resetPull(): void {
      start = undefined;
      distance = 0;
      pullRefreshingRef.current = false;
      if (pullRefreshRearmTimeoutRef.current !== null) {
        window.clearTimeout(pullRefreshRearmTimeoutRef.current);
        pullRefreshRearmTimeoutRef.current = null;
      }
      setPullDistance(0);
      setPullRefreshState("idle");
    }

    function handleStart(event: TouchEvent): void {
      if (pullRefreshingRef.current) return;
      if (start) resetPull();
      const touch = event.touches[0];
      if (
        event.touches.length !== 1 ||
        !touch ||
        getDocumentScrollTop() > 1 ||
        !isPullRefreshStartZone(touch) ||
        isPullRefreshInteractiveTarget(event.target, hasCoarsePointer)
      ) {
        return;
      }
      start = event.touches[0];
    }

    function handleMove(event: TouchEvent): void {
      if (!start) return;
      const touch = event.touches[0];
      if (
        event.touches.length !== 1 ||
        touch.identifier !== start.identifier ||
        getDocumentScrollTop() > 1 ||
        !event.cancelable
      ) {
        resetPull();
        return;
      }

      const deltaX = touch.clientX - start.clientX;
      const deltaY = touch.clientY - start.clientY;
      if (
        !distance &&
        Math.max(Math.abs(deltaX), Math.abs(deltaY)) <
          MANUAL_PULL_REFRESH_START_SLOP
      ) {
        return;
      }
      if (deltaY <= 0 || (!distance && Math.abs(deltaX) > deltaY)) {
        resetPull();
        return;
      }

      // Cancel native scrolling only after recognizing a downward pull.
      event.preventDefault();
      distance = Math.min(MANUAL_PULL_REFRESH_MAX, Math.round(deltaY * 0.55));
      setPullDistance(distance);
      setPullRefreshState(
        distance >= MANUAL_PULL_REFRESH_THRESHOLD ? "ready" : "pulling",
      );
    }

    function handleEnd(event: TouchEvent): void {
      if (!start) return;
      if (
        event.touches.length > 0 ||
        getDocumentScrollTop() > 1 ||
        distance < MANUAL_PULL_REFRESH_THRESHOLD
      ) {
        resetPull();
        return;
      }

      start = undefined;
      if (hasUnsavedPosition) {
        resetPull();
        setConfirmation("refresh");
        return;
      }

      setPullDistance(MANUAL_PULL_REFRESH_THRESHOLD);
      setPullRefreshState("refreshing");
      pullRefreshingRef.current = true;
      pullRefreshTimeoutRef.current = window.setTimeout(() => {
        pullRefreshTimeoutRef.current = null;
        window.location.reload();

        // A standalone PWA can occasionally keep the current document alive
        // while the service worker serves the same entry document. Do not
        // leave the gesture permanently locked in that case.
        pullRefreshRearmTimeoutRef.current = window.setTimeout(() => {
          if (!pullRefreshingRef.current) return;
          pullRefreshingRef.current = false;
          pullRefreshRearmTimeoutRef.current = null;
          setPullDistance(0);
          setPullRefreshState("idle");
        }, 1_200);
      }, 180);
    }

    function handleCancel(): void {
      if (start) resetPull();
    }

    surface.addEventListener("touchstart", handleStart, { passive: true });
    surface.addEventListener("touchmove", handleMove, { passive: false });
    surface.addEventListener("touchend", handleEnd, { passive: true });
    surface.addEventListener("touchcancel", handleCancel, { passive: true });
    return () => {
      surface.removeEventListener("touchstart", handleStart);
      surface.removeEventListener("touchmove", handleMove);
      surface.removeEventListener("touchend", handleEnd);
      surface.removeEventListener("touchcancel", handleCancel);
      if (start) resetPull();
    };
  }, [hasCoarsePointer, hasUnsavedPosition, isCompact, pullRefreshBlocked]);

  function loadPosition(board: Record<string, BoardTile>, rack: string) {
    analysis.reset();
    setAnalysisOpen(false);
    editor.load(board, rack);
  }

  useEffect(() => {
    if (foresightPositionRef.current === analysis.position) return;
    foresightPositionRef.current = analysis.position;
    setForesightOpen(false);
  }, [analysis.position]);

  useEffect(() => {
    if (!data) setAnalysisOpen(false);
  }, [data]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/fixtures?status=reviewed")
      .then((response) => {
        if (!response.ok) throw new Error("Fixture list request failed");
        return response.json() as Promise<FixtureListResponse>;
      })
      .then(({ fixtures, reviewed }) => {
        if (cancelled) return;
        setFixtureNames(fixtures);
        setFixtureReviewStatus(reviewed ?? {});
        setFixtureListState("ready");
      })
      .catch(() => {
        if (!cancelled) setFixtureListState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [fixtureListAttempt]);

  useEffect(() => {
    const restore = location.state as ManualRestoreState | null;
    if (
      !restore ||
      !Array.isArray(restore.board) ||
      typeof restore.rack !== "string"
    )
      return;
    const restoredBoard = Object.fromEntries(
      restore.board.map((tile) => [
        `${tile.row},${tile.col}`,
        {
          letter: tile.letter,
          points: tile.blank ? 0 : (tilePoints[tile.letter] ?? 0),
          ...(tile.blank ? { wildcard: true } : {}),
        },
      ]),
    );
    loadPosition(restoredBoard, restore.rack);
    setAnalysisResult(null);
    setError("");
    setDictionaryOverrideIssues([]);
    setSelectedFixture("");
    setLoadedFixture("");
    if (restore.source === "screenshot") {
      setStatus("Screenshot position loaded. Press Analyze when ready.");
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.key]);

  async function loadFixture(): Promise<void> {
    if (!selectedFixture) return;
    setFixtureError("");
    setLoadingFixture(true);
    const stillCurrent = analysis.capture();
    try {
      const response = await fetch(
        `/api/fixtures/${encodeURIComponent(selectedFixture)}`,
      );
      if (!response.ok) throw new Error("Fixture request failed");
      const { fixture } = (await response.json()) as FixtureResponse;
      if (fixture.reviewed !== true) {
        setFixtureError(
          "This fixture is not reviewed yet. Open Single-Turn References, verify its board coordinates and rack, then choose “Save & mark reviewed” before loading it here.",
        );
        setLoadedFixture("");
        return;
      }
      if (!stillCurrent()) {
        setFixtureError(
          "Your position changed. Choose Load fixture to try again.",
        );
        return;
      }
      loadPosition(
        fixtureToBoard(fixture.occupied_tiles),
        (fixture.rack ?? []).join(""),
      );
      setLoadedFixture(selectedFixture);
      setError("");
      setDictionaryOverrideIssues([]);
      setStatus(`Loaded ${selectedFixture}.`);
      setFixtureOpen(false);
    } catch {
      setFixtureError("Unable to load the selected fixture. Try again.");
      setLoadedFixture("");
    } finally {
      setLoadingFixture(false);
    }
  }

  function openRackEditor() {
    setRackDraft(editor.rack);
    setRackOpen(true);
  }

  function setRack(value: string) {
    if (!value && !manualHintPosition(editor.board, "")) hints.reset();
    analysis.clearPreview();
    editor.setSelectedRackIndex(null);
    editor.setRack(value);
    setError("");
    setStatus("");
  }

  function openTilePicker() {
    analysis.clearPreview();
    setTilePickerOpen(true);
  }

  async function analyzeCurrentBoard(allowInvalidBoardWords = false) {
    if (analyzing) return null;
    if (data) {
      setAnalysisOpen(true);
      return data;
    }
    const rack = normalizeRack(editor.rack).split("");
    const unassignedBlank = Object.keys(editor.board).find(
      (key) => editor.board[key].wildcard && editor.board[key].letter === "?",
    );
    if (unassignedBlank) {
      setError("Choose a letter for each blank tile before analyzing.");
      editor.setWildcardKey(unassignedBlank);
      return null;
    }
    const board = Object.entries(editor.board).map(([key, tile]) => {
      const [row, col] = key.split(",").map(Number);
      return {
        row,
        col,
        letter: tile.letter,
        ...(tile.wildcard ? { blank: true } : {}),
      };
    });
    if (!canAnalyzeRack) {
      setError("Enter your rack before analyzing.");
      if (isCompact) openRackEditor();
      return null;
    }
    setError("");
    setStatus("");
    if (!allowInvalidBoardWords) setDictionaryOverrideIssues([]);
    setAnalyzing(true);
    setForesightOpen(false);
    analysis.reset();
    const stillCurrent = analysis.capture();
    try {
      const request = challenge
        ? initialAnalysis(challenge.request.board, challenge.request.rack,
            allowInvalidBoardWords || challenge.request.allowInvalidBoardWords)
        : initialAnalysis(board, rack, allowInvalidBoardWords);
      const result = await loadInitialAnalysis(request);
      if (!stillCurrent()) return null;
      setDictionaryOverrideIssues([]);
      if (challenge && allowInvalidBoardWords) setOverrideKey(challengeKey);
      analysis.accept(result);
      setAnalysisOpen(true);
      return result;
    } catch (reason) {
      if (!stillCurrent()) return;
      const issues = boardDictionaryIssues(reason);
      if (issues.length && !allowInvalidBoardWords) {
        setError(
          "Some existing board words are not recognized by the selected dictionary.",
        );
        setDictionaryOverrideIssues(issues);
      } else {
        setDictionaryOverrideIssues([]);
        setError(reason instanceof Error ? reason.message : "Analysis failed.");
      }
      return null;
    } finally {
      setAnalyzing(false);
    }
  }

  function runSelectedForesight(): void {
    setForesightOpen(true);
    if (selectedForesightJob) foresightQueue.request(selectedForesightJob);
  }

  function changeForesightMode(mode: "offensive" | "defensive"): void {
    setForesightMode(mode);
    const job = mode === "offensive"
      ? offensiveForesightJob
      : defensiveForesightJob;
    if (foresightOpen && job) foresightQueue.request(job);
  }

  function clearBoard(): void {
    hints.reset();
    analysis.reset();
    setAnalysisOpen(false);
    editor.clearBoard();
    setError("");
    setStatus("Board cleared.");
    setDictionaryOverrideIssues([]);
    setSelectedFixture("");
    setLoadedFixture("");
  }

  const selectPlacement: SuggestionSelection = (
    move,
    dictionaryAnalysis,
    group,
  ) => {
    setSelectedForesightPreview(null);
    analysis.select(move, dictionaryAnalysis, group);
    returnToPreview.current = true;
    setAnalysisOpen(false);
  };

  function previewForesightMove(move: Move): void {
    if (!data) return;
    const dictionaryAnalysis = analyses.find(
      (item) => item.dictionary === data.dictionary,
    );
    if (!dictionaryAnalysis) return;
    setSelectedForesightPreview({
      data,
      move,
      sourcePosition: analysis.position,
    });
    analysis.select(move, dictionaryAnalysis, {
      id: `foresight:${move.word}`,
      word: move.word,
      bestMove: move,
      placementCount: 1,
    });
    returnToPreview.current = true;
    setAnalysisOpen(false);
    setForesightOpen(false);
  }

  function clearActivePreview(): void {
    setSelectedForesightPreview(null);
    analysis.clearPreview();
  }

  function focusPreview(event: Event) {
    if (!returnToPreview.current) return;
    event.preventDefault();
    returnToPreview.current = false;
    previewRef.current?.focus({ preventScroll: true });
    previewRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }

  const resultsPanel = data && (
    <AnalysisSuggestions
      data={data}
      futureRack={[...normalizeRack(editor.rack)]}
      viewKey="manual-board"
      compact={isCompact}
      emptyAction={
        isCompact && (
          <Button
            variant="outline"
            onClick={() => {
              setAnalysisOpen(false);
              openRackEditor();
            }}
          >
            Edit rack
          </Button>
        )
      }
      activePlacement={preview ?? undefined}
      onSelect={selectPlacement}
      onLoadPlacements={(dictionary, word) => {
        const dictionaryAnalysis = analyses.find(
          (item) => item.dictionary === dictionary,
        );
        return dictionaryAnalysis
          ? loadWordPlacements(data, dictionaryAnalysis, word)
          : Promise.resolve([]);
      }}
      onFilterGroups={async (filter, { offset = 0, sort } = {}) => {
        const stillCurrent = analysis.capture();
        const result = await requestSharedAnalysis({
          board: data.board,
          rack: data.rack,
          dictionaries: analyses.map((item) => item.dictionary),
          limitPerWordLength: 5,
          allowInvalidBoardWords: dictionaryWarnings.length > 0,
          filter,
          groupOffset: offset,
          groupSort: sort,
        });
        if (!stillCurrent())
          throw new Error("The position changed. Analyze the board again.");
        return getAnalysisComparisons(result);
      }}
    />
  );

  const mobileActionGroups: MobileBoardActionGroup[] = [
    {
      id: "move",
      label: "Build this position",
      description: "Choose tiles, clear the board, or run analysis.",
      icon: Hand,
      actions: [
        {
          id: "quick-place",
          label: "Pick a tile",
          description: editor.selectedLetter
            ? `Selected ${editor.selectedLetter}. Return to the board to place it.`
            : "Choose a letter once, then tap board squares to place it.",
          icon: Hand,
          onSelect: openTilePicker,
        },
        {
          id: "clear-board",
          label: "Clear board",
          description: "Remove placed tiles and reset the current position.",
          icon: RotateCcw,
          destructive: true,
          disabled: !hasBoardTiles || analyzing,
          onSelect: () => setConfirmation("clear"),
        },
        {
          id: "edit-rack",
          label: "Edit rack",
          icon: Keyboard,
          disabled: analyzing,
          onSelect: openRackEditor,
        },
        ...(data
          ? [
              {
                id: "manual-results",
                label: "View results",
                description: "Open the latest analysis results.",
                icon: ArrowLeft,
                onSelect: () => setAnalysisOpen(true),
              },
            ]
          : []),
      ],
    },
    {
      id: "setup",
      label: "Load position",
      description: "Bring in a board, rack, or reviewed fixture.",
      icon: FolderOpen,
      actions: [
        {
          id: "fixture",
          label: "Load reviewed fixture",
          description: "Choose a saved position from Single-Turn References.",
          icon: FolderOpen,
          onSelect: () => setFixtureOpen(true),
        },
      ],
    },
    {
      id: "tools",
      label: "Board tools",
      description: "Adjust input and tile-selection helpers.",
      icon: Keyboard,
      actions: [
        {
          id: "hook-detector",
          label: "Hook Detector",
          description: "Find straight bingo hooks on the board.",
          icon: Anchor,
          disabled: !hasBoardTiles || hasDisplayedPreview,
          onSelect: () => hookDetector.setOpen(true),
        },
        {
          id: "keyboard",
          label: "Keyboard controls",
          description: editor.keyboardHotkeysEnabled
            ? "Hotkeys are on."
            : "Hotkeys are off.",
          icon: Keyboard,
          onSelect: () => setKeyboardOpen(true),
        },
      ],
    },
  ];

  const placementControls = preview
    ? {
        word: preview.move.word,
        score: preview.move.score,
        position: preview.index + 1,
        total: preview.placements?.length,
        failed: preview.failed,
        disabled: analyzing,
        onCycle: analysis.cycle,
        onRetry: analysis.retryPlacements,
      }
    : selectedForesightPreview
      ? {
          word: selectedForesightPreview.move.word,
          score: selectedForesightPreview.move.score,
          position: 1,
          total: 1,
          disabled: true,
          onCycle: () => undefined,
        }
      : undefined;

  const manualIndicator = (
    <div
      ref={previewRef}
      tabIndex={-1}
      className="scroll-mt-3 rounded-xl focus:outline-none"
      data-manual-preview="true"
    >
      <PlacementCycler
        message={
          hasRack && !challenge
            ? "Use seven or fewer tiles including your draft."
            : analyzing
            ? "Analyzing board…"
            : editor.selectedLetter
              ? `Selected ${editor.selectedLetter} · tap a square`
              : data
                ? "Choose a word from results."
                : canAnalyzeRack
                  ? "Analyze to find a play."
                  : "Add a rack to analyze this board."
        }
        preview={placementControls}
      />
    </div>
  );
  return (
    <section
      ref={manualSectionRef}
      className="manual-analyzer relative min-w-0 space-y-3 max-md:flex max-md:flex-1 max-md:flex-col manualWide:space-y-6"
    >
      <div
        className={`pointer-events-none flex shrink-0 overflow-hidden manualWide:hidden ${pullRefreshState === "idle" || pullRefreshState === "refreshing" ? "motion-safe:transition-[height] motion-safe:duration-150 motion-safe:ease-out" : ""}`}
        style={{ height: `${pullDistance}px` }}
        data-pull-refresh-state={pullRefreshState}
        role="status"
        aria-live="polite"
        aria-hidden={pullDistance === 0 && pullRefreshState === "idle"}
      >
        <div
          className="mx-auto flex items-center gap-2 self-end pb-3 text-xs font-bold text-muted-foreground"
          style={{
            opacity: Math.min(1, pullDistance / MANUAL_PULL_REFRESH_THRESHOLD),
          }}
        >
          <RefreshCw
            className={`h-4 w-4 ${pullRefreshState === "refreshing" ? "animate-spin text-primary" : pullRefreshState === "ready" ? "rotate-180 text-primary" : ""}`}
            aria-hidden="true"
          />
          <span>
            {pullRefreshState === "refreshing"
              ? "Refreshing…"
              : pullRefreshState === "ready"
                ? "Release to refresh"
                : "Pull to refresh"}
          </span>
        </div>
      </div>
      <div
        className={[
          "grid min-w-0 gap-6 max-md:flex-1 max-md:content-start",
          "manualWide:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] manualWide:items-start",
        ].join(" ")}
      >
        <aside className="order-first hidden h-fit space-y-4 rounded-2xl border-2 border-primary/20 bg-card p-4 shadow-sm shadow-primary/5 manualWide:sticky manualWide:top-24 manualWide:block">
          <JsonBoardLoader
            onLoad={(board, rack) => {
              loadPosition(board, rack);
              setSelectedFixture("");
              setLoadedFixture("");
              setError("");
            }}
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Start with your move
            </p>
            <h2 className="mt-1 text-lg font-extrabold tracking-tight">
              Current rack
            </h2>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              {hasDisplayedPreview
                ? "Remaining rack for this preview. Clear preview to restore your rack."
                : "Enter your letters first, then analyze this board position."}
            </p>
          </div>
          <HookDetectorTrigger detector={hookDetector} disabled={!hasBoardTiles || hasDisplayedPreview} />
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void analyzeCurrentBoard();
            }}
            className="space-y-3"
          >
            <label className="block text-sm font-semibold">
              Rack letters
              <RackInputTiles
                value={editor.rack}
                onChange={setRack}
                className="mt-2 h-11 text-base"
              />
            </label>
            <AnalyzerActionButtons
              primaryLabel={data ? "Back to results" : "Analyze"}
              primaryType="submit"
              primaryBusy={analyzing}
              onClear={() => setConfirmation("clear")}
              clearDisabled={
                analyzing || Object.keys(editor.board).length === 0
              }
            />
            {!isCompact && <div className="hidden manualWide:block">
              <ForesightModeSelector
                mode={foresightMode}
                onChange={changeForesightMode}
                defensiveEnabled={defensiveForesightEnabled}
              />
              {foresightMode === "offensive" ? (
                <ForesightPanel
                  open={foresightOpen}
                  stage={foresightStage}
                  result={foresightResult}
                  expanded={expanded}
                  errorMessage={foresightError ?? undefined}
                  disabled={!foresightEligible}
                  blockedMessage={
                    foresightEligibility === "analyzing"
                      ? "Analyze is still running. Foresight will unlock when it finishes."
                      : "Run Analyze first to unlock Foresight for this exact position."
                  }
                  onRun={runSelectedForesight}
                  onToggle={() => setForesightOpen(false)}
                  onPreviewMove={previewForesightMove}
                />
              ) : (
                <DefensiveForesightPanel
                  open={foresightOpen}
                  stage={foresightStage}
                  result={defensiveForesightResult}
                  errorMessage={foresightError ?? undefined}
                  disabled={!defensiveForesightEligible}
                  blockedMessage={
                    !defensiveForesightEnabled
                      ? "Defensive Foresight is disabled for this build."
                      : !foresightEligible
                        ? "Run Analyze first to unlock Defensive Foresight."
                        : "Select an analyzed play to check defensive exposure."
                  }
                  onRun={runSelectedForesight}
                  onToggle={() => setForesightOpen(false)}
                />
              )}
            </div>}
            <button
              type="button"
              className={[
                "flex h-11 w-full items-center justify-center gap-2 rounded-lg",
                "border border-border bg-background px-3 text-sm font-semibold",
              ].join(" ")}
              onClick={() => setTileBagOpen(true)}
              aria-label={`Tile Bag, ${manualInventory.remaining} tiles remaining`}
            >
              <TileBagIcon
                count={manualInventory.remaining}
                className="h-6 w-6"
              />
              Tile Bag
            </button>
          </form>
          <RackTileRow
            value={rackValue}
            readOnly={hasDisplayedPreview}
            selectedIndex={editor.selectedRackIndex}
            draggedIndex={editor.draggedRackIndex}
            dragTarget={editor.dragState?.target}
            className="mt-1"
            onPointerDown={(index, event) =>
              editor.startPointerDrag({ kind: "rack", index }, event)
            }
            onSelectIndex={(index) => {
              if (editor.consumeSuppressedClick()) return;
              editor.setSelectedRackIndex(index);
            }}
            onDragStart={editor.setDraggedRackIndex}
            onDragEnd={() => editor.setDraggedRackIndex(null)}
            onMoveIndex={editor.moveRackTile}
            onDropIndex={(index) => {
              if (editor.draggedRackIndex !== null) {
                editor.moveRackTile(editor.draggedRackIndex, index);
              }
            }}
          />
          <div className="hidden manualWide:block">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Letter palette
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "?"].map((letter) => (
                <button
                  type="button"
                  key={letter}
                  onClick={() => {
                    editor.setSelectedLetter(letter);
                    editor.setSelectedRackIndex(null);
                  }}
                  className={`grid h-8 w-8 place-items-center rounded-md border text-xs font-bold ${editor.selectedLetter === letter && editor.selectedRackIndex === null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>
        </aside>
        <div className="order-last flex min-w-0 justify-center">
          <div className="scrabble-board-width flex min-w-0 flex-col gap-[8px]">
            <div className="hidden manualWide:block">
              <KeyboardTileStatus
                enabled={editor.keyboardHotkeysEnabled}
                armed={editor.keyboardBoardArmed}
                selectedLetter={editor.selectedLetter}
                onToggle={editor.toggleKeyboardHotkeys}
              />
            </div>
            <div className="hidden manualWide:block">
              <MobileTilePicker
                selectedLetter={editor.selectedLetter}
                canUndo={editor.canUndo}
                onSelect={(letter) => {
                  editor.setSelectedLetter(letter);
                  editor.setSelectedRackIndex(null);
                }}
                onClear={() => editor.setSelectedLetter("")}
                onUndo={editor.undoLastPlacement}
              />
            </div>
            <div className="hidden manualWide:block">
              <section
                className="space-y-1.5 rounded-xl border border-primary/20 bg-primary/5 p-2"
                aria-label="Load fixture controls"
              >
                <button
                  type="button"
                  onClick={() => setFixtureExpanded((current) => !current)}
                  aria-expanded={fixtureExpanded}
                  className="flex w-full min-w-0 items-center gap-1.5 text-left"
                >
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Load fixture
                  </span>
                  <span className="truncate text-xs font-semibold text-muted-foreground">
                    {selectedFixture
                      ? fixtureReviewStatus[selectedFixture]
                        ? "Reviewed fixture"
                        : "Needs Single-Turn References review"
                      : "Choose a fixture"}
                  </span>
                  <span
                    aria-hidden="true"
                    className="ml-auto text-xs text-muted-foreground"
                  >
                    {fixtureExpanded ? "▴" : "▾"}
                  </span>
                </button>
                {fixtureExpanded && (
                  <div className="border-t border-primary/20 pt-1.5">
                    <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <select
                        value={selectedFixture}
                        onChange={(event) => {
                          setSelectedFixture(event.target.value);
                          setLoadedFixture("");
                          setFixtureError("");
                        }}
                        className="h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm"
                        disabled={!fixtureNames.length || loadingFixture}
                      >
                        <option value="">Choose a fixture…</option>
                        {fixtureNames.map((name) => (
                          <option key={name} value={name}>
                            {name}{" "}
                            {fixtureReviewStatus[name]
                              ? "· reviewed"
                              : "· needs review"}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={loadFixture}
                        disabled={!selectedFixture || loadingFixture}
                        className="h-10 rounded-md border border-primary/30 bg-background px-3 text-xs font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {loadingFixture ? "Loading…" : "Load fixture"}
                      </button>
                    </div>
                    {loadedFixture && (
                      <p
                        role="status"
                        className="text-xs font-semibold text-emerald-700"
                      >
                        Loaded reviewed fixture: {loadedFixture}
                      </p>
                    )}
                    {selectedFixture &&
                      !fixtureReviewStatus[selectedFixture] && (
                        <>
                          <p className="text-xs font-semibold text-amber-700">
                            Review this fixture in Single-Turn References before loading.
                          </p>
                          <Link
                            to="/analyzer/references/single-turn"
                            className="inline-block text-xs font-semibold text-primary underline underline-offset-2"
                          >
                            Open Single-Turn References
                          </Link>
                        </>
                      )}
                    {fixtureError && (
                      <p
                        role="alert"
                        className="break-words rounded-lg bg-rose-50 p-3 text-xs font-semibold leading-5 text-rose-700"
                      >
                        {fixtureError}
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>
            {!isCompact && (
              <div className="grid min-w-0 grid-cols-1 items-center gap-2 xl:grid-cols-[minmax(0,1fr)_auto]">
                {hints.strip() ?? manualIndicator}
                {hints.desktop(false, analyzing)}
              </div>
            )}
            {selectedForesightPreview && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                <p role="status" className="text-muted-foreground">
                  {selectedPreviewIsStale
                    ? `Showing ${selectedForesightPreview.move.word} from the previous board and rack.`
                    : `Foresight preview: ${selectedForesightPreview.move.word}.`}
                </p>
                <button
                  type="button"
                  data-action-id="clear-placement-preview"
                  onClick={clearActivePreview}
                  className="min-h-8 rounded-md px-2 font-semibold text-primary"
                >
                  Clear preview
                </button>
              </div>
            )}
            <div className="w-full min-w-0">
              <ScrabbleBoard
                board={projected?.board ?? editor.board}
                hookOpenKeys={!hasDisplayedPreview ? hookDetector.selected?.openSquares.map(({ row, col }) => `${row},${col}`) : undefined}
                hookTileKeys={!hasDisplayedPreview ? hookDetector.selected?.hooks.map(({ row, col }) => `${row},${col}`) : undefined}
                affectedKeys={displayedPreviewMove?.tiles.map(
                  (tile) => `${tile.row},${tile.col}`,
                )}
                validationStatus={hasDisplayedPreview ? "valid" : "unchanged"}
                onCellClick={hasDisplayedPreview ? undefined : editor.clickCell}
                onCellDrop={canDragBoard ? editor.dropTile : undefined}
                onBoardTileDragStart={
                  canDragBoard ? editor.setDraggedBoardKey : undefined
                }
                onBoardTilePointerDown={
                  canDragBoard
                    ? (key, event) =>
                        editor.startPointerDrag({ kind: "board", key }, event)
                    : undefined
                }
                shouldSuppressClick={editor.consumeSuppressedClick}
                dragState={editor.dragState}
              />
            </div>
            <section className="min-w-0 manualWide:hidden">
              <div className="flex min-h-8 items-center justify-between gap-2 px-1 max-[360px]:min-h-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {hasDisplayedPreview ? "Remaining rack" : "Current rack"}
                </p>
                {!hasDisplayedPreview && hasRack && (
                  <button
                    type="button"
                    className="min-h-9 rounded-md px-2 text-xs font-bold text-primary max-[360px]:min-h-7"
                    onClick={openRackEditor}
                  >
                    Edit rack
                  </button>
                )}
              </div>
              <RackTileRow
                value={rackValue}
                className="max-[360px]:max-w-[17.5rem]"
                ariaLabel={
                  hasDisplayedPreview
                    ? "Remaining rack tiles"
                    : "Current rack tiles"
                }
                readOnly={hasDisplayedPreview}
                selectedIndex={editor.selectedRackIndex}
                onSelectIndex={(index) => {
                  editor.setSelectedLetter("");
                  editor.setSelectedRackIndex(
                    editor.selectedRackIndex === index ? null : index,
                  );
                }}
              />
            </section>
            {!hasDisplayedPreview && <HookDetectorSelection detector={hookDetector} />}
            {data && (
              <div className="hidden min-w-0 flex-wrap gap-2 manualWide:flex">
                <button
                  type="button"
                  data-action-id="manual-results"
                  onClick={() => setAnalysisOpen(true)}
                  className="hidden min-h-10 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-primary manualWide:inline-flex"
                >
                  Back to results
                </button>
                {preview && !selectedForesightPreview && (
                  <button
                    type="button"
                    data-action-id="clear-placement-preview"
                    onClick={clearActivePreview}
                    className="min-h-10 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-muted-foreground"
                  >
                    Clear preview
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="manualWide:hidden">
        <Drawer
          open={isCompact && foresightOpen}
          onOpenChange={setForesightOpen}
          autoFocus
        >
          <DrawerContent standard className="gap-3 overflow-hidden px-4">
            <DrawerHeader className="shrink-0 px-0 pb-0 text-left">
              <DrawerTitle>Foresight results</DrawerTitle>
              <DrawerDescription className="sr-only">
                Review future play paths or defensive threats for this position.
              </DrawerDescription>
              <ForesightModeSelector
                mode={foresightMode}
                onChange={changeForesightMode}
                defensiveEnabled={defensiveForesightEnabled}
              />
            </DrawerHeader>
            <div
              data-vaul-no-drag=""
              className="min-h-0 min-w-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(12px+env(safe-area-inset-bottom))]"
            >
              {foresightMode === "offensive" ? (
                <ForesightPanel
                  open={foresightOpen}
                  stage={foresightStage}
                  result={foresightResult}
                  expanded={expanded}
                  errorMessage={foresightError ?? undefined}
                  disabled={!foresightEligible}
                  showTrigger={false}
                  showHeading={false}
                  blockedMessage={
                    foresightEligibility === "analyzing"
                      ? "Analyze is still running. Foresight will unlock when it finishes."
                      : "Run Analyze first to unlock Foresight for this exact position."
                  }
                  onRun={runSelectedForesight}
                  onToggle={() => setForesightOpen(false)}
                  onPreviewMove={previewForesightMove}
                />
              ) : (
                <DefensiveForesightPanel
                  open={foresightOpen}
                  stage={foresightStage}
                  result={defensiveForesightResult}
                  errorMessage={foresightError ?? undefined}
                  disabled={!defensiveForesightEligible}
                  showTrigger={false}
                  showHeading={false}
                  blockedMessage={
                    !defensiveForesightEnabled
                      ? "Defensive Foresight is disabled for this build."
                      : !foresightEligible
                        ? "Run Analyze first to unlock Defensive Foresight."
                        : "Select an analyzed play to check defensive exposure."
                  }
                  onRun={runSelectedForesight}
                  onToggle={() => setForesightOpen(false)}
                />
              )}
            </div>
          </DrawerContent>
        </Drawer>
      </div>
      <HookDetectorSurface detector={hookDetector} compact={isCompact} />
      <MobileBoardActionBar
        mobileBreakpoint="lg"
        compactOnTablet
        menuAsDrawer
        mobileLayout="compact-row"
        indicator={isCompact && (hints.strip() ?? manualIndicator)}
        hint={isCompact && hints.button(false, analyzing)}
        sticky
        primary={{
          id: data ? "manual-results" : canAnalyzeRack ? "analyze" : "edit-rack",
          label: data
            ? "Results"
            : canAnalyzeRack
              ? error
                ? "Retry"
                : "Analyze"
              : "Add Rack",
          tone: canAnalyzeRack ? "analysis" : undefined,
          busy: analyzing,
          busyLabel: "Analyzing…",
          disabled: analyzing,
          icon: data ? ArrowLeft : canAnalyzeRack ? Sparkles : Keyboard,
          hideIcon: true,
          onClick: canAnalyzeRack ? () => void analyzeCurrentBoard() : openRackEditor,
        }}
        secondary={{
          id: "load-json",
          label: "Load JSON",
          iconOnly: true,
          icon: Clipboard,
          onClick: () => setJsonOpen(true),
        }}
        trailingActions={[
          {
            id: "foresight",
            label: foresightMode === "defensive" ? "Defensive Foresight" : "Foresight",
            icon: isForesightBusy(foresightStage) ? LoaderCircle : Telescope,
            busy: isForesightBusy(foresightStage),
            disabled: !foresightEligible,
            onClick: runSelectedForesight,
          },
          {
            id: "tile-bag",
            label: "Tile Bag",
            icon: PackageOpen,
            iconNode: (
              <TileBagIcon
                count={manualInventory.remaining}
                className="h-7 w-7"
              />
            ),
            onClick: () => setTileBagOpen(true),
          },
        ]}
        groups={mobileActionGroups}
        status={
          error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : status ? (
            <p role="status">{status}</p>
          ) : undefined
        }
      />
      <ManualTileBagSurface
        open={tileBagOpen}
        onOpenChange={setTileBagOpen}
        compact={isCompact}
        bag={manualInventory.bag}
        board={editor.board}
        rack={manualInventory.rack}
        remaining={manualInventory.remaining}
      />
      {isCompact ? (
        <Drawer open={analysisOpen} onOpenChange={setAnalysisOpen} autoFocus>
          <DrawerContent
            standard
            onCloseAutoFocus={focusPreview}
            className="h-[80dvh] max-h-[80dvh] gap-3 overflow-hidden px-4"
          >
            <DrawerHeader className="shrink-0 px-0 pb-0 text-left">
              <DrawerTitle>Manual board results</DrawerTitle>
              <DrawerDescription className="sr-only">
                Choose a word to preview its placements on your board.
              </DrawerDescription>
            </DrawerHeader>
            <div
              data-vaul-no-drag=""
              className="min-h-0 min-w-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(12px+env(safe-area-inset-bottom))]"
            >
              {resultsPanel}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Sheet open={analysisOpen} onOpenChange={setAnalysisOpen}>
          <SheetContent
            side="right"
            onCloseAutoFocus={focusPreview}
            className="flex w-[min(92vw,64rem)] flex-col sm:max-w-none"
          >
            <SheetHeader className="pr-10 text-left">
              <SheetTitle>Manual board results</SheetTitle>
              <SheetDescription>
                Choose a word to preview its placements on your board.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-5 min-h-0 min-w-0 flex-1 overflow-y-auto">
              {resultsPanel}
            </div>
          </SheetContent>
        </Sheet>
      )}
      <Drawer open={isCompact && rackOpen} onOpenChange={setRackOpen} autoFocus>
        <DrawerContent standard className="px-4">
          <DrawerHeader className="shrink-0 px-0 pb-3 pt-0 text-left">
            <DrawerTitle>{hasRack ? "Edit rack" : "Add rack"}</DrawerTitle>
            <DrawerDescription className="sr-only">
              Type or paste up to seven letters. Use ? for a blank.
            </DrawerDescription>
          </DrawerHeader>
          <div
            data-vaul-no-drag=""
            className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                setRack(rackDraft);
                setRackOpen(false);
              }}
            >
              <RackInputTiles
                value={rackDraft}
                onChange={setRackDraft}
                className="h-11 text-base"
                autoFocus
              />
              <RackTileRow
                value={rackDraft}
                ariaLabel="Rack draft tiles"
                readOnly
              />
              <Button
                type="submit"
                className="min-h-11 w-full"
                disabled={!hasRack && !rackDraft}
              >
                Use rack
              </Button>
            </form>
          </div>
        </DrawerContent>
      </Drawer>
      <Drawer
        open={isCompact && tilePickerOpen}
        onOpenChange={setTilePickerOpen}
        autoFocus
      >
        <DrawerContent standard className="px-4">
          <DrawerHeader className="shrink-0 px-0 pb-3 pt-0 text-left">
            <DrawerTitle>Pick a tile</DrawerTitle>
            <DrawerDescription className="sr-only">
              Choose a letter, then tap a board square to place it.
            </DrawerDescription>
          </DrawerHeader>
          <div
            data-vaul-no-drag=""
            className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <MobileTilePicker
              startExpanded
              selectedLetter={editor.selectedLetter}
              canUndo={editor.canUndo}
              onSelect={(letter) => {
                editor.setSelectedLetter(letter);
                editor.setSelectedRackIndex(null);
                setTilePickerOpen(false);
              }}
              onClear={() => editor.setSelectedLetter("")}
              onUndo={editor.undoLastPlacement}
            />
          </div>
        </DrawerContent>
      </Drawer>
      <Drawer
        open={isCompact && keyboardOpen}
        onOpenChange={setKeyboardOpen}
        autoFocus
      >
        <DrawerContent standard className="px-4">
          <DrawerHeader className="shrink-0 px-0 pb-3 pt-0 text-left">
            <DrawerTitle>Keyboard controls</DrawerTitle>
            <DrawerDescription className="sr-only">
              Use letter keys to choose tiles while the board is active.
            </DrawerDescription>
          </DrawerHeader>
          <div
            data-vaul-no-drag=""
            className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <KeyboardTileStatus
              enabled={editor.keyboardHotkeysEnabled}
              armed={editor.keyboardBoardArmed}
              selectedLetter={editor.selectedLetter}
              onToggle={editor.toggleKeyboardHotkeys}
            />
          </div>
        </DrawerContent>
      </Drawer>
      <Drawer open={isCompact && jsonOpen} onOpenChange={setJsonOpen} autoFocus>
        <DrawerContent standard className="px-4">
          <DrawerHeader className="shrink-0 px-0 pb-3 pt-0 text-left">
            <DrawerTitle>Paste board &amp; rack JSON</DrawerTitle>
            <DrawerDescription className="sr-only">
              Load a saved board and rack from JSON.
            </DrawerDescription>
          </DrawerHeader>
          <div
            data-vaul-no-drag=""
            className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <JsonBoardLoader
              autoFocus
              alwaysExpanded
              draft={{ value: jsonDraft, onChange: setJsonDraft }}
              requirePreview={hasBoardTiles || hasRack}
              onLoad={(board, rack) => {
                loadPosition(board, rack);
                setSelectedFixture("");
                setLoadedFixture("");
                setError("");
                setDictionaryOverrideIssues([]);
                setStatus("Loaded board and rack from JSON.");
                setJsonOpen(false);
              }}
            />
          </div>
        </DrawerContent>
      </Drawer>
      <Drawer
        open={isCompact && fixtureOpen}
        onOpenChange={(open) => {
          if (!loadingFixture) setFixtureOpen(open);
        }}
        autoFocus
      >
        <DrawerContent standard className="px-4">
          <DrawerHeader className="shrink-0 px-0 pb-3 pt-0 text-left">
            <DrawerTitle>Load reviewed fixture</DrawerTitle>
            <DrawerDescription className="sr-only">
              Choose a reviewed board position from Single-Turn References.
            </DrawerDescription>
          </DrawerHeader>
          <div
            data-vaul-no-drag=""
            className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <div className="space-y-3">
              {fixtureListState === "loading" && (
                <p role="status">Loading reviewed fixtures…</p>
              )}
              {fixtureListState === "error" && (
                <div className="space-y-2">
                  <p role="alert" className="text-sm text-destructive">
                    Unable to load reviewed fixtures.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setFixtureListState("loading");
                      setFixtureListAttempt((attempt) => attempt + 1);
                    }}
                  >
                    Retry
                  </Button>
                </div>
              )}
              {fixtureListState === "ready" && !fixtureNames.length && (
                <div className="space-y-2 text-sm">
                  <p>No reviewed fixtures available.</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFixtureOpen(false);
                        setJsonOpen(true);
                      }}
                    >
                      Load JSON
                    </Button>
                    <Link
                      to="/analyzer/references/single-turn"
                      className="font-semibold text-primary underline"
                    >
                      Open Single-Turn References
                    </Link>
                  </div>
                </div>
              )}
              {fixtureNames.length > 0 && (
                <>
                  <select
                    aria-label="Reviewed fixture"
                    value={selectedFixture}
                    onChange={(event) => {
                      setSelectedFixture(event.target.value);
                      setLoadedFixture("");
                      setFixtureError("");
                    }}
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    disabled={!fixtureNames.length || loadingFixture}
                  >
                    <option value="">Choose a fixture…</option>
                    {fixtureNames.map((name) => (
                      <option key={name} value={name}>
                        {name}{" "}
                        {fixtureReviewStatus[name]
                          ? "· reviewed"
                          : "· needs review"}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (hasBoardTiles || hasRack) setConfirmation("fixture");
                      else void loadFixture();
                    }}
                    disabled={!selectedFixture || loadingFixture}
                    className="h-11 w-full rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loadingFixture
                      ? "Loading…"
                      : fixtureError
                        ? "Retry load"
                        : "Load fixture"}
                  </button>
                </>
              )}
              {fixtureError && (
                <p role="alert" className="text-sm text-destructive">
                  {fixtureError}
                </p>
              )}
              {loadedFixture && (
                <p
                  role="status"
                  className="text-xs font-semibold text-emerald-700"
                >
                  Loaded reviewed fixture: {loadedFixture}
                </p>
              )}
              {selectedFixture && !fixtureReviewStatus[selectedFixture] && (
                <>
                  <p className="text-xs font-semibold text-amber-700">
                    Review this fixture in Single-Turn References before loading.
                  </p>
                  <Link
                    to="/analyzer/references/single-turn"
                    className="inline-block text-xs font-semibold text-primary underline underline-offset-2"
                  >
                    Open Single-Turn References
                  </Link>
                </>
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>
      {error && (
        <p
          role="alert"
          className="scrabble-board-width mx-auto hidden break-words rounded-lg bg-rose-50 p-3 text-sm font-semibold leading-5 text-rose-700 manualWide:block"
        >
          {error}
        </p>
      )}
      <AlertDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmation(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmation === "refresh"
                ? "Refresh app?"
                : confirmation === "fixture"
                  ? "Replace this position?"
                  : "Clear the board?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation === "refresh"
                ? "Reloading will discard your current position and any unfinished JSON."
                : confirmation === "fixture"
                  ? "The fixture will replace the current board and rack."
                  : "Remove all placed tiles and keep the current rack."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={
                confirmation === "fixture"
                  ? undefined
                  : "bg-destructive text-destructive-foreground hover:bg-destructive/90"
              }
              onClick={() => {
                if (confirmation === "refresh") window.location.reload();
                if (confirmation === "clear") clearBoard();
                if (confirmation === "fixture") void loadFixture();
              }}
            >
              {confirmation === "refresh"
                ? "Refresh app"
                : confirmation === "fixture"
                  ? "Load fixture"
                  : "Clear board"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DictionaryWarningDialog
        open={dictionaryOverrideIssues.length > 0}
        issues={dictionaryOverrideIssues}
        title="Continue with dictionary warning?"
        description="The board contains words missing from one or more selected word lists. Analysis may miss dictionary-specific words."
        continueLabel={analyzing ? "Analyzing…" : "Analyze anyway"}
        onOpenChange={(open) => {
          if (!open && !analyzing) setDictionaryOverrideIssues([]);
        }}
        onContinue={() => {
          if (analyzing) return;
          setDictionaryOverrideIssues([]);
          void analyzeCurrentBoard(true);
        }}
      />
      <BlankTileDialog
        open={Boolean(editor.wildcardKey)}
        onOpenChange={(open) => {
          if (!open) editor.setWildcardKey(null);
        }}
        onSelect={(letter) => {
          editor.chooseWildcardLetter(letter);
          setError("");
        }}
      />
    </section>
  );
}
