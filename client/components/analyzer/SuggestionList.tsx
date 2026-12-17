import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type {
  DictionaryAnalysis,
  DictionaryName,
  Move,
  WordGroupSummary,
} from "@shared/api";
import SuggestionGroupTables, {
  CompactSuggestionGroups,
  type PreparedAnalysis,
} from "@/components/analyzer/SuggestionGroupTables";
import {
  filterWordGroups,
  getWordGroups,
  groupKey,
  moveKey,
  sortWordGroups,
  type ActiveSuggestionPlacement,
  type SuggestionSelection,
} from "@/lib/suggestion-groups";
import {
  nextSuggestionSortState,
  type SuggestionSortMode,
  type SuggestionSortState,
} from "@/lib/suggestion-sorting";
import type { FilterGroupsOptions, TargetedMoveFilter } from "@/lib/suggestion-filtering";
import { rackHasExactSequence } from "@shared/exact-sequence";
import { markAnalyzer } from "@/lib/analyzer-performance";
import {
  cancelPendingPlacementQueries,
  isPlacementQueryAbort,
} from "@/lib/placement-query-cache";
import ScoreThresholdFilters, {
  type ScoreThreshold,
} from "@/components/analyzer/ScoreThresholdFilters";
import { ArrowLeft, ChevronDown, Search } from "lucide-react";

type Props = {
  analyses: DictionaryAnalysis[];
  rack: string[];
  sourceKey: string;
  viewKey?: string;
  compact?: boolean;
  onSelect?: SuggestionSelection;
  activePlacement?: ActiveSuggestionPlacement;
  onLoadPlacements?: (
    dictionary: DictionaryName,
    word: string,
  ) => Promise<Move[]>;
  onFilterGroups?: (
    filter: TargetedMoveFilter,
    options?: FilterGroupsOptions,
  ) => Promise<DictionaryAnalysis[]>;
  onFilterCleared?: () => void;
};

type SuggestionViewState = {
  sourceSignature: string;
  visibleAnalyses: DictionaryAnalysis[];
  parentScoreFilters: ScoreThreshold[];
  childScoreFilters: ScoreThreshold[];
  parentContainsInput: string;
  parentCoordinateInput: string;
  parentExcludeInput: boolean;
  sequenceMode: boolean;
  sequenceInput: string;
  extraBoardLetters: number;
  childContainsInput: string;
  childCoordinateInput: string;
  childExcludeInput: boolean;
  parentFilter: TargetedMoveFilter | null;
  childFilter: TargetedMoveFilter | null;
  parentSortState: SuggestionSortState;
  childSortState: SuggestionSortState;
  expandedKey: string | null;
  placements: Record<string, Move[]>;
  detailError: string;
  selectedRowKey: string | null;
};

const suggestionViewCache = new Map<string, SuggestionViewState>();

function getSourceSignature(analyses: DictionaryAnalysis[]): string {
  return analyses
    .map((analysis) =>
      [
        analysis.dictionary,
        analysis.recommendation?.word ?? "",
        analysis.totalWordGroups,
        analysis.totalPlacements,
        analysis.groups
          .map(
            (group) =>
              `${group.id}:${group.word}:${group.bestMove.score}:${group.placementCount}`,
          )
          .join(","),
      ].join(":"),
    )
    .join("|");
}

const SORT_BUTTONS: Array<[SuggestionSortMode, string]> = [
  ["letters", "Word length"],
  ["points", "Points"],
  ["alphabetical", "A–Z"],
];

const COMPACT_SORT_LABELS: Record<SuggestionSortMode, string> = {
  letters: "Length",
  points: "Points",
  alphabetical: "A–Z",
};

function describeTargetFilter(filter: TargetedMoveFilter): string {
  if (filter.sequence) return `exact ${filter.sequence}${"*".repeat(filter.extraBoardLetters ?? 0)}`;
  const prefix = filter.exclude ? "Excluding words with any of " : "";
  if (filter.contains && filter.coordinate)
    return `${prefix}${filter.contains} at ${filter.coordinate}`;
  if (filter.contains) return `${prefix}contains letters ${filter.contains}`;
  return `${prefix}target ${filter.coordinate}`;
}

export default function SuggestionList({
  analyses,
  rack,
  sourceKey,
  viewKey,
  compact = false,
  onSelect,
  activePlacement,
  onLoadPlacements,
  onFilterGroups,
  onFilterCleared,
}: Props) {
  const sourceSignature = useMemo(
    () => `${sourceKey}:${getSourceSignature(analyses)}`,
    [analyses, sourceKey],
  );
  const cacheId = viewKey ?? sourceSignature;
  const cachedView = suggestionViewCache.get(cacheId);
  const restoredView =
    cachedView?.sourceSignature === sourceSignature ? cachedView : null;
  const [visibleAnalyses, setVisibleAnalyses] = useState(
    () => restoredView?.visibleAnalyses ?? analyses,
  );
  const [parentScoreFilters, setParentScoreFilters] = useState<
    ScoreThreshold[]
  >(() => restoredView?.parentScoreFilters ?? []);
  const [childScoreFilters, setChildScoreFilters] = useState<ScoreThreshold[]>(
    () => restoredView?.childScoreFilters ?? [],
  );
  const [parentContainsInput, setParentContainsInput] = useState(
    () => restoredView?.parentContainsInput ?? "",
  );
  const [parentCoordinateInput, setParentCoordinateInput] = useState(
    () => restoredView?.parentCoordinateInput ?? "",
  );
  const [parentExcludeInput, setParentExcludeInput] = useState(
    () => restoredView?.parentExcludeInput ?? false,
  );
  const [sequenceMode, setSequenceMode] = useState(() => restoredView?.sequenceMode ?? false);
  const [sequenceInput, setSequenceInput] = useState(() => restoredView?.sequenceInput ?? "");
  const [extraBoardLetters, setExtraBoardLetters] = useState(() => restoredView?.extraBoardLetters ?? 0);
  const [childContainsInput, setChildContainsInput] = useState(
    () => restoredView?.childContainsInput ?? "",
  );
  const [childCoordinateInput, setChildCoordinateInput] = useState(
    () => restoredView?.childCoordinateInput ?? "",
  );
  const [childExcludeInput, setChildExcludeInput] = useState(
    () => restoredView?.childExcludeInput ?? false,
  );
  const [parentFilter, setParentFilter] = useState<TargetedMoveFilter | null>(
    () => restoredView?.parentFilter ?? null,
  );
  const [childFilter, setChildFilter] = useState<TargetedMoveFilter | null>(
    () => restoredView?.childFilter ?? null,
  );
  const [filterError, setFilterError] = useState("");
  const [filtering, setFiltering] = useState(false);
  const defaultSortMode = "points";
  const [parentSortState, setParentSortState] = useState<SuggestionSortState>(
    () =>
      restoredView?.parentSortState ?? {
        mode: defaultSortMode,
        direction: "descending",
      },
  );
  const [childSortState, setChildSortState] = useState<SuggestionSortState>(
    () =>
      restoredView?.childSortState ?? {
        mode: "points",
        direction: "descending",
      },
  );
  const [expandedKey, setExpandedKey] = useState<string | null>(
    () => restoredView?.expandedKey ?? null,
  );
  const [placements, setPlacements] = useState<Record<string, Move[]>>(
    () => restoredView?.placements ?? {},
  );
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [detailError, setDetailError] = useState(
    () => restoredView?.detailError ?? "",
  );
  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(
    () => restoredView?.selectedRowKey ?? null,
  );
  const activeLevel = expandedKey ? "placements" : "words";
  const viewIdentityRef = useRef(`${cacheId}:${sourceSignature}`);
  const filterRequestRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);

  function writeViewCache(updates: Partial<SuggestionViewState> = {}): void {
    suggestionViewCache.set(cacheId, {
      sourceSignature,
      visibleAnalyses,
      parentScoreFilters,
      childScoreFilters,
      parentContainsInput,
      parentCoordinateInput,
      parentExcludeInput,
      sequenceMode,
      sequenceInput,
      extraBoardLetters,
      childContainsInput,
      childCoordinateInput,
      childExcludeInput,
      parentFilter,
      childFilter,
      parentSortState,
      childSortState,
      expandedKey,
      placements,
      detailError,
      selectedRowKey,
      ...updates,
    });
  }

  useEffect(() => {
    const nextIdentity = `${cacheId}:${sourceSignature}`;
    if (viewIdentityRef.current === nextIdentity)
      return cancelPendingPlacementQueries;
    viewIdentityRef.current = nextIdentity;
    filterRequestRef.current += 1;
    const nextCachedView = suggestionViewCache.get(cacheId);
    const nextRestoredView =
      nextCachedView?.sourceSignature === sourceSignature
        ? nextCachedView
        : null;
    setVisibleAnalyses(nextRestoredView?.visibleAnalyses ?? analyses);
    setParentFilter(nextRestoredView?.parentFilter ?? null);
    setChildFilter(nextRestoredView?.childFilter ?? null);
    setParentScoreFilters(nextRestoredView?.parentScoreFilters ?? []);
    setChildScoreFilters(nextRestoredView?.childScoreFilters ?? []);
    setParentContainsInput(nextRestoredView?.parentContainsInput ?? "");
    setParentCoordinateInput(nextRestoredView?.parentCoordinateInput ?? "");
    setParentExcludeInput(nextRestoredView?.parentExcludeInput ?? false);
    setSequenceMode(nextRestoredView?.sequenceMode ?? false);
    setSequenceInput(nextRestoredView?.sequenceInput ?? "");
    setExtraBoardLetters(nextRestoredView?.extraBoardLetters ?? 0);
    setChildContainsInput(nextRestoredView?.childContainsInput ?? "");
    setChildCoordinateInput(nextRestoredView?.childCoordinateInput ?? "");
    setChildExcludeInput(nextRestoredView?.childExcludeInput ?? false);
    setParentSortState(
      nextRestoredView?.parentSortState ?? {
        mode: defaultSortMode,
        direction: "descending",
      },
    );
    setChildSortState(
      nextRestoredView?.childSortState ?? {
        mode: "points",
        direction: "descending",
      },
    );
    setExpandedKey(nextRestoredView?.expandedKey ?? null);
    setPlacements(nextRestoredView?.placements ?? {});
    setLoadingKey(null);
    setDetailError(nextRestoredView?.detailError ?? "");
    setSelectedRowKey(nextRestoredView?.selectedRowKey ?? null);
    setFilterError("");
    markAnalyzer("result-model-ready");
    return cancelPendingPlacementQueries;
  }, [analyses, cacheId, defaultSortMode, sourceSignature]);

  useEffect(() => {
    writeViewCache();
  }, [
    visibleAnalyses,
    parentScoreFilters,
    childScoreFilters,
    parentContainsInput,
    parentCoordinateInput,
    parentExcludeInput,
    sequenceMode,
    sequenceInput,
    extraBoardLetters,
    childContainsInput,
    childCoordinateInput,
    childExcludeInput,
    parentFilter,
    childFilter,
    parentSortState,
    childSortState,
    expandedKey,
    placements,
    detailError,
    selectedRowKey,
  ]);

  useEffect(() => {
    if (!selectedRowKey) return;
    const frame = window.requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLElement>('[data-analysis-selected="true"]')
        ?.scrollIntoView({ block: "center", inline: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedRowKey, expandedKey, visibleAnalyses]);

  const wordDictionaries = useMemo(() => {
    const result = new Map<string, number>();
    visibleAnalyses.forEach((analysis) => {
      new Set(getWordGroups(analysis).map((group) => group.word)).forEach(
        (word) => {
          result.set(word, (result.get(word) ?? 0) + 1);
        },
      );
    });
    return result;
  }, [visibleAnalyses]);

  const preparedAnalyses = useMemo<PreparedAnalysis[]>(() => {
    return visibleAnalyses.map((analysis) => {
      const sourceGroups = getWordGroups(analysis);
      const filteredGroups =
        parentFilter && !parentFilter.coordinate
          ? filterWordGroups(sourceGroups, parentFilter)
          : sourceGroups;
      const scoreFiltered = parentScoreFilters.length
        ? filteredGroups.filter((group) =>
            parentScoreFilters.some(
              (threshold) => group.bestMove.score >= threshold,
            ),
          )
        : filteredGroups;
      const orderedGroups = parentFilter?.sequence
        ? scoreFiltered
        : sortWordGroups(scoreFiltered, parentSortState);
      const ranks = new Map(
        sourceGroups.map((group, index) => [group.id, group.rank ?? index + 1]),
      );
      return { analysis, groups: orderedGroups, ranks };
    });
  }, [visibleAnalyses, parentFilter, parentScoreFilters, parentSortState]);

  function toggleScoreThreshold(
    level: "parent" | "child",
    threshold: ScoreThreshold,
  ): void {
    const update = (current: ScoreThreshold[]) =>
      current.includes(threshold)
        ? current.filter((value) => value !== threshold)
        : [...current, threshold];
    if (level === "parent") setParentScoreFilters(update);
    else setChildScoreFilters(update);
  }

  function updateSort(mode: SuggestionSortMode): void {
    markAnalyzer("sort-click");
    if (activeLevel === "placements") {
      setChildSortState((current) => nextSuggestionSortState(current, mode));
    } else {
      const next = nextSuggestionSortState(parentSortState, mode);
      setParentSortState(next);
      if (parentFilter?.sequence && onFilterGroups) {
        void refreshSortedSequence(parentFilter, next, parentSortState);
      }
    }
  }

  async function refreshSortedSequence(
    filter: TargetedMoveFilter,
    sort: SuggestionSortState,
    previous: SuggestionSortState,
  ): Promise<void> {
    const request = ++filterRequestRef.current;
    setFiltering(true);
    setFilterError("");
    try {
      const next = await onFilterGroups?.(filter, {
        sort,
        isCurrent: () => request === filterRequestRef.current,
        preserveSelection: true,
      });
      if (request === filterRequestRef.current && next) setVisibleAnalyses(next);
    } catch (reason) {
      if (request !== filterRequestRef.current) return;
      setParentSortState(previous);
      setFilterError(reason instanceof Error ? reason.message : "Unable to sort results.");
    } finally {
      if (request === filterRequestRef.current) setFiltering(false);
    }
  }

  function validateFilter(): TargetedMoveFilter | null {
    if (activeLevel === "words" && sequenceMode) {
      const sequence = sequenceInput.trim().toUpperCase();
      if (!/^[A-Z]+$/.test(sequence)) {
        setFilterError("Enter an exact sequence using A–Z.");
        return null;
      }
      if (!rackHasExactSequence(rack, sequence)) {
        setFilterError("Exact sequence must use letters from the rack.");
        return null;
      }
      return { sequence, extraBoardLetters };
    }
    const contains = (
      activeLevel === "placements" ? childContainsInput : parentContainsInput
    )
      .trim()
      .toUpperCase();
    const coordinate = (
      activeLevel === "placements"
        ? childCoordinateInput
        : parentCoordinateInput
    )
      .trim()
      .toUpperCase();
    const exclude =
      activeLevel === "placements" ? childExcludeInput : parentExcludeInput;
    if (!contains && !coordinate) {
      setFilterError("Enter text, a target square, or both.");
      return null;
    }
    if (contains && !/^[A-Z?]+$/.test(contains)) {
      setFilterError("Contains must use A–Z characters or ?.");
      return null;
    }
    if (contains && coordinate && contains.length > 1) {
      setFilterError("A target square can only be combined with one letter.");
      return null;
    }
    if (coordinate && !/^[A-O](1[0-5]|[1-9])$/.test(coordinate)) {
      setFilterError("Target must be a square such as F6.");
      return null;
    }
    return {
      ...(contains ? { contains } : {}),
      ...(coordinate ? { coordinate } : {}),
      ...(exclude ? { exclude: true } : {}),
    };
  }

  async function applyTargetFilter(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    const filter = validateFilter();
    if (!filter) return;
    setFilterError("");
    if (activeLevel === "placements") {
      setChildFilter(filter);
      return;
    }
    setFiltering(true);
    const request = ++filterRequestRef.current;
    try {
      const nextAnalyses = onFilterGroups
        ? await onFilterGroups(filter, {
            sort: parentSortState,
            isCurrent: () => request === filterRequestRef.current,
          })
        : analyses;
      if (request !== filterRequestRef.current) return;
      setVisibleAnalyses(nextAnalyses);
      setParentFilter(filter);
      setExpandedKey(null);
    } catch (reason) {
      if (request !== filterRequestRef.current) return;
      setFilterError(
        reason instanceof Error ? reason.message : "Unable to filter results.",
      );
    } finally {
      if (request === filterRequestRef.current) setFiltering(false);
    }
  }

  async function loadMoreGroups(): Promise<void> {
    if (!parentFilter?.sequence || !onFilterGroups || filtering) return;
    const offset = Math.max(...visibleAnalyses.map((item) => item.groups.length));
    const request = ++filterRequestRef.current;
    setFiltering(true);
    setFilterError("");
    try {
      const next = await onFilterGroups(parentFilter, {
        offset,
        sort: parentSortState,
        isCurrent: () => request === filterRequestRef.current,
        preserveSelection: true,
      });
      if (request !== filterRequestRef.current) return;
      setVisibleAnalyses((current) => current.map((item) => {
        const page = next.find((entry) => entry.dictionary === item.dictionary);
        return page ? { ...item, groups: [...item.groups, ...page.groups] } : item;
      }));
    } catch (reason) {
      if (request === filterRequestRef.current) setFilterError(
        reason instanceof Error ? reason.message : "Unable to load more results.",
      );
    } finally {
      if (request === filterRequestRef.current) setFiltering(false);
    }
  }

  function clearTargetFilter(): void {
    if (activeLevel === "placements") {
      setChildFilter(null);
      setChildContainsInput("");
      setChildCoordinateInput("");
      setChildExcludeInput(false);
      return;
    }
    filterRequestRef.current += 1;
    setFiltering(false);
    setVisibleAnalyses(analyses);
    setParentFilter(null);
    setParentContainsInput("");
    setParentCoordinateInput("");
    setParentExcludeInput(false);
    setSequenceInput("");
    setFilterError("");
    onFilterCleared?.();
  }

  function returnToResults(): void {
    const nextSelectedRowKey = expandedKey ?? selectedRowKey;
    setExpandedKey(null);
    setChildFilter(null);
    setChildContainsInput("");
    setChildCoordinateInput("");
    setChildExcludeInput(false);
    setChildScoreFilters([]);
    setDetailError("");
    setSelectedRowKey(nextSelectedRowKey);
    writeViewCache({
      expandedKey: null,
      childFilter: null,
      childContainsInput: "",
      childCoordinateInput: "",
      childExcludeInput: false,
      childScoreFilters: [],
      detailError: "",
      selectedRowKey: nextSelectedRowKey,
    });
  }

  async function toggleGroup(
    analysis: DictionaryAnalysis,
    group: WordGroupSummary,
  ): Promise<void> {
    const key = groupKey(analysis.dictionary, group);
    const nextExpandedKey = expandedKey === key ? null : key;
    if (expandedKey === key) {
      setExpandedKey(null);
      setDetailError("");
      writeViewCache({ expandedKey: null, detailError: "" });
      return;
    }
    setExpandedKey(nextExpandedKey);
    setDetailError("");
    setSelectedRowKey(key);
    writeViewCache({
      expandedKey: nextExpandedKey,
      detailError: "",
      selectedRowKey: key,
    });
    if (placements[key] || !onLoadPlacements) return;
    setLoadingKey(key);
    try {
      const nextPlacements = await onLoadPlacements(
        analysis.dictionary,
        group.word,
      );
      setPlacements((current) => ({ ...current, [key]: nextPlacements }));
      writeViewCache({
        placements: { ...placements, [key]: nextPlacements },
      });
    } catch (reason) {
      if (isPlacementQueryAbort(reason)) return;
      setDetailError(
        reason instanceof Error ? reason.message : "Unable to load placements.",
      );
    } finally {
      setLoadingKey(null);
    }
  }

  const selectParentMove: SuggestionSelection = (move, analysis, group) => {
    // A new top-level selection replaces the context of the open detail table.
    // Keeping the old placements expanded makes the preview and result context
    // look like they belong to different moves.
    setExpandedKey(null);
    setDetailError("");
    const selectedParentKey = groupKey(analysis.dictionary, group);
    setSelectedRowKey(selectedParentKey);
    writeViewCache({
      expandedKey: null,
      detailError: "",
      selectedRowKey: selectedParentKey,
    });
    onSelect?.(move, analysis, group);
  };

  const containsInput =
    activeLevel === "placements" ? childContainsInput : parentContainsInput;
  const coordinateInput =
    activeLevel === "placements" ? childCoordinateInput : parentCoordinateInput;
  const excludeInput =
    activeLevel === "placements" ? childExcludeInput : parentExcludeInput;
  const activeFilter =
    activeLevel === "placements" ? childFilter : parentFilter;
  const sortState =
    activeLevel === "placements" ? childSortState : parentSortState;
  const SuggestionGroups = compact
    ? CompactSuggestionGroups
    : SuggestionGroupTables;

  return (
    <div ref={listRef} className="min-w-0 space-y-2 sm:space-y-5">
      <form
        className="rounded-lg border border-border bg-muted/30 p-1.5 sm:rounded-xl sm:p-3"
        onSubmit={(event) => void applyTargetFilter(event)}
      >
        <div
          className={`flex min-w-0 items-center gap-2 whitespace-nowrap border-b border-border/60 pb-1.5 sm:pb-2 ${compact ? "flex-wrap" : "overflow-x-auto"}`}
        >
          <div className="flex shrink-0 items-center gap-2">
            {activeLevel === "placements" && (
              <button
                type="button"
                onClick={returnToResults}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to results
              </button>
            )}
            <p className="text-sm font-semibold">
              {activeLevel === "placements" ? "Placements" : "Moves"}
            </p>
          </div>
          <div
            className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5"
            aria-label={`Sort ${activeLevel}`}
          >
            {SORT_BUTTONS.map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={sortState.mode === mode}
                onClick={() => updateSort(mode)}
                className={`rounded-md px-1.5 py-1 text-[11px] font-semibold sm:px-2 sm:text-xs ${sortState.mode === mode ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                <span className="sm:hidden">{COMPACT_SORT_LABELS[mode]}</span>
                <span className="hidden sm:inline">{label}</span>
                {sortState.mode === mode
                  ? sortState.direction === "ascending"
                    ? " ↑"
                    : " ↓"
                  : ""}
              </button>
            ))}
          </div>
          <ScoreThresholdFilters
            activeThresholds={
              activeLevel === "placements"
                ? childScoreFilters
                : parentScoreFilters
            }
            onToggle={(threshold) =>
              toggleScoreThreshold(
                activeLevel === "placements" ? "child" : "parent",
                threshold,
              )
            }
          />
        </div>
        {activeLevel === "words" && (
          <div className="mt-2 flex gap-1" aria-label="Filter type">
            {([false, true] as const).map((exact) => (
              <button
                key={String(exact)}
                type="button"
                data-action-id={exact ? "results-exact-sequence" : undefined}
                aria-pressed={sequenceMode === exact}
                onClick={() => {
                  if (sequenceMode === exact) return;
                  filterRequestRef.current += 1;
                  setSequenceMode(exact);
                  setVisibleAnalyses(analyses);
                  setParentFilter(null);
                  setExpandedKey(null);
                  setFiltering(false);
                  setFilterError("");
                  onFilterCleared?.();
                }}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${sequenceMode === exact ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}
              >
                {exact && <Search className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />}
                {exact ? "Exact sequence" : "Letters / target"}
              </button>
            ))}
          </div>
        )}
        {activeLevel === "words" && sequenceMode ? (
          <div className="mt-2 space-y-2">
            <p className="hidden text-xs text-muted-foreground md:block">The sequence stays together and uses rack tiles. Each * matches a letter already on the board.</p>
            <div className="grid grid-cols-[minmax(0,1fr)_4rem_auto] items-end gap-2 md:grid-cols-[minmax(0,1fr)_auto_auto]">
              <label className="min-w-0 text-[11px] font-semibold text-muted-foreground">
                Exact sequence
                <input
                  value={sequenceInput}
                  onChange={(event) => setSequenceInput(event.target.value.toUpperCase())}
                  placeholder="JO"
                  aria-label="Exact sequence"
                  className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-2 text-sm font-bold uppercase"
                />
              </label>
              <label className="text-[11px] font-semibold text-muted-foreground">
                <span className="md:hidden">Board *</span>
                <span className="hidden md:inline">Extra board letters</span>
                <select
                  aria-label="Extra board letters"
                  value={extraBoardLetters}
                  onChange={(event) => setExtraBoardLetters(Number(event.target.value))}
                  className="mt-1 h-10 w-16 rounded-lg border border-input bg-background px-2 text-sm md:w-auto"
                >
                  <option value={0}>0</option>
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                </select>
              </label>
              <button type="submit" disabled={filtering} className="h-10 whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
                {filtering ? "Filtering…" : "Filter"}
              </button>
            </div>
          </div>
        ) : (
        <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] items-end gap-2 sm:mt-3">
          <label className="min-w-0 text-[11px] font-semibold text-muted-foreground">
            Contains letters
            <input
              value={containsInput}
              onChange={(event) => {
                const value = event.target.value
                  .toUpperCase()
                  .replace(/ /g, "?");
                if (activeLevel === "placements") setChildContainsInput(value);
                else setParentContainsInput(value);
              }}
              placeholder="ERS"
              aria-label={`${activeLevel} contains filter`}
              className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-sm font-bold uppercase"
            />
          </label>
          <label className="min-w-0 text-[11px] font-semibold text-muted-foreground">
            Target
            <input
              value={coordinateInput}
              maxLength={3}
              onChange={(event) =>
                activeLevel === "placements"
                  ? setChildCoordinateInput(event.target.value.toUpperCase())
                  : setParentCoordinateInput(event.target.value.toUpperCase())
              }
              placeholder="F6"
              aria-label={`${activeLevel} target filter`}
              className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-sm font-bold uppercase"
            />
          </label>
          <label className="flex h-9 shrink-0 items-center gap-1 rounded-lg border border-input bg-background px-2 text-xs font-semibold text-muted-foreground">
            <input
              type="checkbox"
              checked={excludeInput}
              onChange={(event) =>
                activeLevel === "placements"
                  ? setChildExcludeInput(event.target.checked)
                  : setParentExcludeInput(event.target.checked)
              }
              aria-label="Exclude matching moves"
            />
            Exclude
          </label>
          <button
            type="submit"
            disabled={filtering}
            className="h-9 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
          >
            {filtering ? "Filtering…" : "Filter"}
          </button>
        </div>
        )}
        {activeFilter && (
          <div className="mt-1 flex items-center justify-between rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary sm:mt-2">
            <span>
              {activeLevel === "placements" ? "Placements · " : "Words · "}
              {describeTargetFilter(activeFilter)}
            </span>
            <button
              type="button"
              onClick={clearTargetFilter}
              className="rounded px-1 text-base leading-none"
              aria-label="Clear active filter"
            >
              ×
            </button>
          </div>
        )}
        {filterError && (
          <p
            className="mt-2 text-xs font-semibold text-destructive"
            role="alert"
          >
            {filterError}
          </p>
        )}
      </form>
      <SuggestionGroups
        preparedAnalyses={preparedAnalyses}
        childScoreFilters={childScoreFilters}
        childFilter={childFilter}
        parentFilter={parentFilter}
        parentSortState={parentSortState}
        childSortState={childSortState}
        expandedKey={expandedKey}
        placements={placements}
        loadingKey={loadingKey}
        detailError={detailError}
        wordDictionaries={wordDictionaries}
        selectedRowKey={
          activePlacement
            ? expandedKey === activePlacement.groupKey
              ? `${activePlacement.groupKey}:${moveKey(activePlacement.move)}`
              : activePlacement.groupKey
            : selectedRowKey
        }
        onSelect={(move, analysis, group) => {
          markAnalyzer("move-selected");
          const selectedChildKey = expandedKey
            ? `${expandedKey}:${moveKey(move)}`
            : moveKey(move);
          setSelectedRowKey(selectedChildKey);
          writeViewCache({ selectedRowKey: selectedChildKey });
          onSelect?.(move, analysis, group);
        }}
        onSelectParent={(move, analysis, group) => {
          markAnalyzer("move-selected");
          selectParentMove(move, analysis, group);
        }}
        onToggleGroup={(analysis, group) => void toggleGroup(analysis, group)}
      />
      {activeLevel === "words" && parentFilter?.sequence && visibleAnalyses.some((item) => item.groups.length < item.totalWordGroups) && (
        <button
          type="button"
          disabled={filtering}
          onClick={() => void loadMoreGroups()}
          className="min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-primary disabled:opacity-50"
        >
          {filtering ? "Loading…" : "Show more matching moves"}
        </button>
      )}
    </div>
  );
}
