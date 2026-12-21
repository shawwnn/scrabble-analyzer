import { initialAnalysis, loadInitialAnalysis } from "@/lib/initial-analysis";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnalyzeResponse,
  Move,
  MoveRecommendation,
} from "@shared/api";
import AnalysisSuggestions, {
  getAnalysisComparisons,
} from "@/components/analyzer/AnalysisSuggestions";
import DictionaryWarningDialog from "@/components/DictionaryWarningDialog";
import { Button } from "@/components/ui/button";
import { AnalysisRequestError } from "@/lib/analyze-api";
import { loadWordPlacements } from "@/lib/analyzer-analysis";
import { analysisPositionKey, requestSharedAnalysis } from "@/lib/shared-analysis-cache";
import { boardToAnalysisInput } from "@/lib/analysis-input";
import { normalizeRack } from "@/lib/rack";
import {
  groupKey,
  type ActiveSuggestionPlacement,
  type SuggestionSelection,
} from "@/lib/suggestion-groups";
import type { TargetedMoveFilter } from "@/lib/suggestion-filtering";
import type { BoardTile } from "@/lib/game-data";

type Props = {
  board: Record<string, BoardTile>;
  rack: string;
  turnKey: string;
  onMoveSelected?: (move: Move | null) => void;
  onMoveChosen: (
    selection: ActiveSuggestionPlacement,
    loadPlacements?: () => Promise<Move[]>,
  ) => boolean;
  activePlacement?: ActiveSuggestionPlacement;
  autoAnalyze?: boolean;
  compactResults?: boolean;
  onResultsChange?: (hasResults: boolean, rackSignature?: string, overrideKey?: string) => void;
  onBusyChange?: (busy: boolean) => void;
  futureBag?: string[];
};

type CachedAnalysisState = {
  key: string;
  data: AnalyzeResponse | null;
  selected: Move | null;
  filteredRecommendation: MoveRecommendation | null | undefined;
  error: string;
  dictionaryIssues: string[];
};

let cachedAnalysis: CachedAnalysisState | null = null;

function dictionaryMismatch(issues: string[]): boolean {
  return (
    issues.length > 0 &&
    issues.every((issue) =>
      issue.includes("on the board is not in the word list."),
    )
  );
}

function rackSignature(value: string): string {
  return [...normalizeRack(value)].sort().join("");
}

export default function GameAnalysisPanel({
  board,
  rack,
  turnKey,
  autoAnalyze = false,
  compactResults = false,
  onMoveSelected,
  onMoveChosen,
  activePlacement,
  onResultsChange,
  onBusyChange,
  futureBag,
}: Props) {
  const currentRackLetters = normalizeRack(rack);
  const currentRackSignature = rackSignature(currentRackLetters);
  const cacheKey = useMemo(
    () => analysisPositionKey(turnKey, initialAnalysis(boardToAnalysisInput(board), [...currentRackSignature])),
    [turnKey, board, currentRackSignature],
  );
  const cachedState = cachedAnalysis?.key === cacheKey ? cachedAnalysis : null;
  const [data, setData] = useState<AnalyzeResponse | null>(
    () => cachedState?.data ?? null,
  );
  const [selected, setSelected] = useState<Move | null>(
    () => cachedState?.selected ?? null,
  );
  const [filteredRecommendation, setFilteredRecommendation] = useState<
    MoveRecommendation | null | undefined
  >(() => cachedState?.filteredRecommendation);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(() => cachedState?.error ?? "");
  const [dictionaryIssues, setDictionaryIssues] = useState<string[]>(
    () => cachedState?.dictionaryIssues ?? [],
  );
  const requestId = useRef(0);
  const autoAnalysisStarted = useRef(false);
  const onMoveSelectedRef = useRef(onMoveSelected);
  const cacheKeyRef = useRef(cacheKey);

  useEffect(() => {
    onMoveSelectedRef.current = onMoveSelected;
  }, [onMoveSelected]);

  const analyses = useMemo(
    () => (data ? getAnalysisComparisons(data) : []),
    [data],
  );

  useEffect(() => {
    onBusyChange?.(analyzing);
    return () => onBusyChange?.(false);
  }, [analyzing, onBusyChange]);

  const updateCache = useCallback(
    (updates: Partial<Omit<CachedAnalysisState, "key">>) => {
      const current =
        cachedAnalysis?.key === cacheKey
          ? cachedAnalysis
          : {
              key: cacheKey,
              data: null,
              selected: null,
              filteredRecommendation: undefined,
              error: "",
              dictionaryIssues: [],
            };
      cachedAnalysis = { ...current, ...updates };
    },
    [cacheKey],
  );

  useEffect(() => {
    return () => {
      requestId.current += 1;
    };
  }, [cacheKey]);

  useEffect(() => {
    if (cacheKeyRef.current === cacheKey) return;
    cacheKeyRef.current = cacheKey;
    cachedAnalysis = null;
    setData(null);
    setSelected(null);
    setFilteredRecommendation(undefined);
    setAnalyzing(false);
    setError("");
    setDictionaryIssues([]);
    onResultsChange?.(false);
    onMoveSelectedRef.current?.(null);
  }, [cacheKey, onResultsChange]);

  useEffect(() => {
    onResultsChange?.(
      Boolean(data),
      data ? rackSignature(data.rack.join("")) : undefined,
      analyses.some(item => item.warnings?.length) ? cacheKey : undefined,
    );
  }, [data, analyses, cacheKey, onResultsChange]);

  const runAnalysis = useCallback(
    async (allowInvalidBoardWords = false): Promise<void> => {
      const rackLetters = currentRackLetters.split("");
      if (!rackLetters.length) {
        setError("Pick the current rack from the tile bag before analyzing.");
        return;
      }

      autoAnalysisStarted.current = true;
      const currentRequestId = ++requestId.current;
      setAnalyzing(true);
      setError("");
      setDictionaryIssues([]);
      updateCache({ error: "", dictionaryIssues: [] });

      try {
        const result = await loadInitialAnalysis(
          initialAnalysis(boardToAnalysisInput(board), rackLetters, allowInvalidBoardWords),
        );
        if (currentRequestId !== requestId.current) return;
        const nextRecommendation = result.recommendation ?? null;
        setData(result);
        setFilteredRecommendation(undefined);
        setSelected(nextRecommendation);
        updateCache({
          data: result,
          selected: nextRecommendation,
          filteredRecommendation: undefined,
          error: "",
          dictionaryIssues: [],
        });
        onMoveSelectedRef.current?.(nextRecommendation);
      } catch (reason) {
        if (currentRequestId !== requestId.current) return;
        const issues =
          reason instanceof AnalysisRequestError ? reason.issues : [];
        if (dictionaryMismatch(issues) && !allowInvalidBoardWords) {
          setError(
            "Some existing board words are not recognized by the selected dictionaries.",
          );
          setDictionaryIssues(issues);
          updateCache({
            error:
              "Some existing board words are not recognized by the selected dictionaries.",
            dictionaryIssues: issues,
          });
        } else {
          setDictionaryIssues([]);
          const message =
            reason instanceof Error ? reason.message : "Analysis failed.";
          setError(message);
          updateCache({ error: message, dictionaryIssues: [] });
        }
      } finally {
        if (currentRequestId === requestId.current) setAnalyzing(false);
      }
    },
    [board, currentRackLetters, updateCache],
  );

  useEffect(() => {
    if (
      !autoAnalyze ||
      autoAnalysisStarted.current ||
      data ||
      dictionaryIssues.length ||
      !currentRackLetters
    )
      return;

    const timeout = window.setTimeout(() => {
      if (!autoAnalysisStarted.current) void runAnalysis();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [
    autoAnalyze,
    currentRackLetters,
    data,
    dictionaryIssues.length,
    runAnalysis,
  ]);

  const displayedRecommendation =
    filteredRecommendation === undefined
      ? (data?.recommendation ?? null)
      : filteredRecommendation;

  const selectMove: SuggestionSelection = (move, analysis, group) => {
    if (!data) return;
    const placementCount =
      analyses
        .find((item) => item.dictionary === analysis.dictionary)
        ?.groups.find((item) => item.word === group.word)?.placementCount ??
      group.placementCount;
    const loadPlacements =
      placementCount > 1
        ? () =>
            loadWordPlacements(data, analysis, group.word, { keepAlive: true })
        : undefined;

    if (
      !onMoveChosen(
        { groupKey: groupKey(analysis.dictionary, group), move },
        loadPlacements,
      )
    )
      return;

    setSelected(move);
    updateCache({ selected: move });
  };

  const previewedMove = activePlacement?.move ?? selected;
  const analyzedRackSignature = data ? rackSignature(data.rack.join("")) : "";
  const rackChangedSinceAnalysis =
    Boolean(data) && analyzedRackSignature !== currentRackSignature;
  const showAnalyzeButton = !data || rackChangedSinceAnalysis;

  return (
    <section className="mt-0 space-y-2 rounded-xl border-0 bg-transparent p-0 shadow-none sm:mt-4 sm:space-y-4 sm:rounded-2xl sm:border sm:border-primary/20 sm:bg-primary/5 sm:p-4 sm:shadow-sm">
      <div className="hidden flex-wrap items-start justify-between gap-3 sm:flex">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Turn analyzer
          </p>
          <h2 className="mt-1 text-lg font-bold">Best moves for this turn</h2>
          <p className="mt-1 hidden text-xs leading-5 text-muted-foreground sm:block">
            Uses the saved board and the rack selected from the tile bag. The
            rack is read-only while reviewing an ongoing game.
          </p>
        </div>
      </div>

      <div
        className={`grid gap-3 rounded-xl border border-primary/15 bg-background/80 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end ${!showAnalyzeButton ? "hidden sm:grid" : ""}`}
      >
        <div className="hidden min-w-0 sm:block">
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Rack source
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            Uses the single rack shown below.
          </p>
          <p className="mt-1 hidden text-xs leading-5 text-muted-foreground sm:block">
            {selected
              ? "Tiles previewed on the board remain included in analysis."
              : "The rack below is the only rack used for this turn."}
          </p>
          {!currentRackLetters && (
            <p className="mt-2 hidden text-xs leading-5 text-muted-foreground sm:block">
              Pick the rack from the turn controls below before analyzing.
            </p>
          )}
        </div>
        {showAnalyzeButton && (
          <div className="flex gap-2 sm:flex-col">
            <Button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={analyzing || !currentRackLetters}
              className="h-10 flex-1 sm:min-w-32"
            >
              {analyzing ? "Analyzing…" : data ? "Reanalyze" : "Analyze"}
            </Button>
          </div>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="break-words rounded-lg bg-rose-50 p-3 text-sm font-semibold leading-5 text-rose-700"
        >
          {error}
        </p>
      )}

      {displayedRecommendation && (
        <div className="hidden rounded-xl border border-primary/20 bg-background p-3 sm:block">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
              Best move
            </span>
            <strong className="text-lg">{displayedRecommendation.word}</strong>
            <span className="font-bold text-primary">
              {displayedRecommendation.score} points
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {displayedRecommendation.explanation}
          </p>
          {previewedMove &&
            previewedMove.word !== displayedRecommendation.word && (
              <p className="mt-2 text-xs font-semibold text-primary">
                Previewing {previewedMove.word} on the board.
              </p>
            )}
        </div>
      )}

      {data ? (
        <div className="rounded-lg border border-border bg-card p-0 sm:rounded-xl sm:p-3">
          <AnalysisSuggestions
            data={data}
            futureRack={[...normalizeRack(rack)]}
            futureBag={futureBag}
            viewKey={cacheKey}
            compact={compactResults}
            onSelect={selectMove}
            activePlacement={activePlacement}
            onLoadPlacements={(dictionary, word) => {
              const analysis = analyses.find(
                (item) => item.dictionary === dictionary,
              );
              return analysis
                ? loadWordPlacements(data, analysis, word)
                : Promise.resolve([]);
            }}
            onFilterGroups={(filter: TargetedMoveFilter, { offset = 0, sort, isCurrent = () => true, preserveSelection = false } = {}) =>
              requestSharedAnalysis({
                board: boardToAnalysisInput(board),
                rack: data.rack,
                dictionaries: analyses.map((analysis) => analysis.dictionary),
                limitPerWordLength: 5,
                allowInvalidBoardWords: analyses.some(
                  (analysis) => (analysis.warnings?.length ?? 0) > 0,
                ),
                filter,
                groupOffset: offset,
                groupSort: sort,
              }).then((result) => {
                if (offset > 0 || preserveSelection || !isCurrent()) return getAnalysisComparisons(result);
                setFilteredRecommendation(result.recommendation);
                const nextRecommendation = result.recommendation ?? null;
                setSelected(nextRecommendation);
                updateCache({
                  filteredRecommendation: result.recommendation,
                  selected: nextRecommendation,
                });
                onMoveSelectedRef.current?.(nextRecommendation);
                return getAnalysisComparisons(result);
              })
            }
            onFilterCleared={() => {
              setFilteredRecommendation(undefined);
              const next = data.recommendation ?? null;
              setSelected(next);
              updateCache({
                filteredRecommendation: undefined,
                selected: next,
              });
              onMoveSelectedRef.current?.(next);
            }}
            onFilterRestored={(next) => {
              setFilteredRecommendation(next);
              setSelected(next);
              updateCache({ filteredRecommendation: next, selected: next });
              onMoveSelectedRef.current?.(next);
            }}
          />
        </div>
      ) : (
        <p className="block rounded-xl border border-dashed border-primary/20 bg-background/70 p-4 text-sm text-muted-foreground">
          Analyze the current turn to see ranked moves, filters, and the full
          move table.
        </p>
      )}

      <DictionaryWarningDialog
        open={dictionaryIssues.length > 0}
        issues={dictionaryIssues}
        title="Continue with dictionary warning?"
        description="The current board contains words missing from one or more selected dictionaries. Analysis may miss dictionary-specific words."
        continueLabel={analyzing ? "Analyzing…" : "Analyze anyway"}
        onOpenChange={(open) => {
          if (!open && !analyzing) setDictionaryIssues([]);
        }}
        onContinue={() => {
          if (!analyzing) {
            setDictionaryIssues([]);
            void runAnalysis(true);
          }
        }}
      />
    </section>
  );
}
