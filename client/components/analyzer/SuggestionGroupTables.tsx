import type { SuggestionSelection } from "@/lib/suggestion-groups";
import { Fragment, type ReactNode } from "react";
import type { DictionaryAnalysis, FutureWordsResponse, Move, WordGroupSummary } from "@shared/api";
import { formatCoordinate } from "@shared/coordinates";
import UsedTiles from "@/components/analyzer/UsedTiles";
import {
  filterSuggestionMoves,
  type TargetedMoveFilter,
} from "@/lib/suggestion-filtering";
import { groupKey, moveKey, sortPlacementMoves } from "@/lib/suggestion-groups";
import type { SuggestionSortState } from "@/lib/suggestion-sorting";
import goldBadge from "@/assets/rank-badges/rank-gold.svg";
import silverBadge from "@/assets/rank-badges/rank-silver.svg";
import threeBadge from "@/assets/rank-badges/rank-three.svg";
import type { ScoreThreshold } from "@/components/analyzer/ScoreThresholdFilters";
import { ChevronDown } from "lucide-react";

export type PreparedAnalysis = {
  analysis: DictionaryAnalysis;
  groups: WordGroupSummary[];
  ranks: Map<string, number>;
};

type Props = {
  preparedAnalyses: PreparedAnalysis[];
  childScoreFilters: ScoreThreshold[];
  childFilter: TargetedMoveFilter | null;
  parentFilter: TargetedMoveFilter | null;
  parentSortState: SuggestionSortState;
  childSortState: SuggestionSortState;
  expandedKey: string | null;
  placements: Record<string, Move[]>;
  loadingKey: string | null;
  detailError: string;
  wordDictionaries: Map<string, number>;
  selectedRowKey: string | null;
  onSelect?: SuggestionSelection;
  onSelectParent?: SuggestionSelection;
  onToggleGroup: (
    analysis: DictionaryAnalysis,
    group: WordGroupSummary,
  ) => void;
};

function hooks(move: Move): string {
  return move.hooks.length
    ? move.hooks
        .map(
          (hook) => `${hook.letter} (${formatCoordinate(hook.row, hook.col)})`,
        )
        .join(", ")
    : "—";
}

function rankRowClass(rank: number): string {
  if (rank === 1)
    return "border-l-4 border-l-amber-400 bg-amber-50/80 dark:bg-amber-950/30";
  if (rank === 2)
    return "border-l-4 border-l-slate-400 bg-slate-50/80 dark:bg-slate-50/10";
  if (rank === 3)
    return "border-l-4 border-l-orange-400 bg-orange-50/80 dark:bg-orange-950/30";
  if (rank >= 4 && rank <= 5)
    return "border-l-4 border-l-violet-300 bg-violet-50/50 dark:bg-violet-950/25";
  if (rank >= 6 && rank <= 7)
    return "border-l-4 border-l-sky-300 bg-sky-50/50 dark:bg-sky-950/25";
  if (rank >= 8 && rank <= 10)
    return "border-l-4 border-l-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/25";
  return "";
}

function rankBadge(rank: number): string | null {
  if (rank === 1) return goldBadge;
  if (rank === 2) return silverBadge;
  if (rank === 3) return threeBadge;
  return null;
}

function RankIndicator({ rank }: { rank: number }) {
  const badge = rankBadge(rank);
  return badge ? (
    <img src={badge} alt={`Rank ${rank}`} className="h-6 w-6 sm:h-7 sm:w-7" />
  ) : (
    rank
  );
}

function groupSections(
  groups: WordGroupSummary[],
  state: SuggestionSortState,
): Array<[number, WordGroupSummary[]]> {
  if (state.mode !== "letters") return groups.length ? [[0, groups]] : [];
  const sections = new Map<number, WordGroupSummary[]>();
  groups.forEach((group) => {
    const section = sections.get(group.bestMove.wordLength);
    if (section) section.push(group);
    else sections.set(group.bestMove.wordLength, [group]);
  });
  return [...sections.entries()].sort(([a], [b]) =>
    state.direction === "ascending" ? a - b : b - a,
  );
}

function childRows(
  rawPlacements: Move[],
  filter: TargetedMoveFilter | null,
  parentFilter: TargetedMoveFilter | null,
  scoreFilters: ScoreThreshold[],
  sortState: SuggestionSortState,
): Move[] {
  const matchingParent = parentFilter?.sequence
    ? filterSuggestionMoves(rawPlacements, parentFilter)
    : rawPlacements;
  const filtered = filter ? filterSuggestionMoves(matchingParent, filter) : matchingParent;
  const scored = scoreFilters.length
    ? filtered.filter((move) =>
        scoreFilters.some((threshold) => move.score >= threshold),
      )
    : filtered;
  return sortPlacementMoves(scored, sortState);
}

function MoveResultsTable({ children }: { children: ReactNode }) {
  return (
    <div
      className="w-full min-w-0 overflow-x-auto overscroll-x-contain"
      aria-label="Move results; scroll horizontally for placement details"
    >
      <table className="w-full min-w-[620px] text-left text-[13px] sm:min-w-[700px] sm:text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="w-9 min-w-9 whitespace-nowrap border-r border-border bg-card px-1 py-2 sm:w-14 sm:min-w-14 sm:px-3">
              <span className="sr-only">Expand</span>
            </th>
            <th className="w-11 min-w-11 whitespace-nowrap px-1.5 py-2 sm:w-16 sm:min-w-16 sm:px-3">Rank</th>
            <th className="w-32 min-w-32 whitespace-nowrap px-1.5 py-2 sm:w-36 sm:min-w-36 sm:px-3">Word</th>
            <th className="w-16 min-w-16 whitespace-nowrap px-1.5 py-2 sm:w-20 sm:min-w-20 sm:px-3">Points</th>
            <th className="w-28 min-w-28 whitespace-nowrap px-1.5 py-2 sm:w-32 sm:min-w-32 sm:px-3">
              <span className="sm:hidden">Used</span><span className="hidden sm:inline">Used tiles</span>
            </th>
            <th className="w-36 min-w-36 whitespace-nowrap px-1.5 py-2 sm:w-40 sm:min-w-40 sm:px-3">Best placement</th>
            <th className="w-24 min-w-24 whitespace-nowrap px-1.5 py-2 sm:w-28 sm:min-w-28 sm:px-3">Placements</th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function CompactResultHeader() {
  return (
    <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center border-b border-border px-2 py-1 text-[11px] font-semibold text-muted-foreground">
      <span>Rank</span>
      <span className="sr-only">Move</span>
      <span className="sr-only">Placements</span>
    </div>
  );
}

function CompactResultLine({ rank, selected = false, children }: {
  rank: number;
  selected?: boolean;
  children: ReactNode;
}) {
  return (
    <div data-analysis-selected={selected ? "true" : undefined} className={`grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center ${selected ? "ring-2 ring-inset ring-primary" : ""}`}>
      <div className="flex min-h-11 items-center justify-center border-r border-border/60 px-1 font-semibold" aria-label={`Rank ${rank}`}>
        <RankIndicator rank={rank} />
      </div>
      {children}
    </div>
  );
}

function ResultSection({ title, compact = false, children }: {
  title: string;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={compact ? title : undefined}
      className={compact ? "min-w-0 rounded-lg border border-border" : "overflow-hidden rounded-lg border border-border sm:rounded-xl"}
    >
      {compact ? (
        <h3 className="rounded-t-lg border-b border-border bg-muted/40 px-2 py-1.5 text-sm font-bold">{title}</h3>
      ) : (
        <div className="border-b border-border bg-muted/40 px-2 py-1.5 text-sm font-bold sm:px-3 sm:py-2">{title}</div>
      )}
      {children}
    </section>
  );
}

export function FutureSuggestionGroups({ results, compact, sort }: {
  results: FutureWordsResponse["results"];
  compact: boolean;
  sort: "length" | "alphabetical";
}) {
  return (
    <div className={compact ? "space-y-2" : "space-y-2 sm:space-y-4"}>
      {results.map(({ dictionary, words, total }) => {
        const ranks = new Map(words.map(({ word }, index) => [word, index + 1]));
        const sections = new Map<number, typeof words>();
        for (const entry of words) {
          const length = sort === "length" ? entry.word.length : 0;
          const section = sections.get(length) ?? [];
          section.push(entry);
          sections.set(length, section);
        }
        return (
          <ResultSection key={dictionary} title={`${dictionary} · ${total} words`} compact={compact}>
            {!words.length && <p className="px-3 py-4 text-sm text-muted-foreground">No matching future words with these bag tiles.</p>}
            {[...sections.entries()].map(([length, entries]) => (
              <div key={length} className="min-w-0 border-b border-border last:border-b-0">
                {compact ? (
                  <h4 className="bg-muted/30 px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                    {length ? `${length} letters` : "Words · alphabetical"}
                  </h4>
                ) : (
                  <h3 className="px-2 py-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground sm:px-3 sm:py-2">
                    {length ? `${length} letters` : "Words · alphabetical"}
                  </h3>
                )}
                {compact ? <>
                  <CompactResultHeader />
                  <ul className="divide-y divide-border">
                    {entries.map(({ word, bagTiles }) => {
                      const rank = ranks.get(word) ?? 0;
                      return (
                        <li key={word} className={rankRowClass(rank)}>
                          <CompactResultLine rank={rank}>
                            <div className="min-w-0 px-2 py-2">
                              <span className="block text-sm font-bold leading-tight">{word}</span>
                              <div className="mt-1 flex items-center gap-1">
                                <span className="text-[11px] font-semibold text-muted-foreground">Used</span>
                                {bagTiles.length ? <UsedTiles compact tiles={bagTiles.map((letter) => ({ letter, blank: letter === "?" }))} /> : <span className="text-xs text-muted-foreground">Rack only</span>}
                              </div>
                            </div>
                            <span aria-hidden="true" />
                          </CompactResultLine>
                        </li>
                      );
                    })}
                  </ul>
                </> : (
                  <MoveResultsTable>
                    {entries.map(({ word, bagTiles }) => {
                      const rank = ranks.get(word) ?? 0;
                      return (
                        <tr key={word} className={`border-t border-border ${rankRowClass(rank)}`}>
                          <td className="border-r border-border bg-inherit px-1 py-2 sm:px-3" />
                          <td className="px-1.5 py-2 font-semibold sm:px-3"><RankIndicator rank={rank} /></td>
                          <td className="px-1.5 py-2 font-bold sm:px-3">{word}</td>
                          <td className="px-1.5 py-2 text-muted-foreground sm:px-3">—</td>
                          <td className="px-1.5 py-2 align-top sm:px-3">
                            {bagTiles.length ? <UsedTiles compact tiles={bagTiles.map((letter) => ({ letter, blank: letter === "?" }))} /> : <span className="text-xs text-muted-foreground">Rack only</span>}
                          </td>
                          <td className="px-1.5 py-2 text-muted-foreground sm:px-3">—</td>
                          <td className="px-1.5 py-2 text-muted-foreground sm:px-3">—</td>
                        </tr>
                      );
                    })}
                  </MoveResultsTable>
                )}
              </div>
            ))}
          </ResultSection>
        );
      })}
    </div>
  );
}

export default function SuggestionGroupTables({
  preparedAnalyses,
  childScoreFilters,
  childFilter,
  parentFilter,
  parentSortState,
  childSortState,
  expandedKey,
  placements,
  loadingKey,
  detailError,
  wordDictionaries,
  selectedRowKey,
  onSelect,
  onSelectParent,
  onToggleGroup,
}: Props) {
  return (
    <div className="space-y-2 sm:space-y-4">
      {preparedAnalyses.map(({ analysis, groups, ranks }) => (
        <ResultSection key={analysis.dictionary} title={analysis.dictionary}>
          {!groups.length && (
            <p className="px-3 py-4 text-sm text-muted-foreground">
              No words match the current filters.
            </p>
          )}
          {groupSections(groups, parentSortState).map(
            ([length, sectionGroups]) => (
              <div
                key={`${analysis.dictionary}-${length}`}
                className="min-w-0 border-b border-border last:border-b-0"
              >
                <h3 className="px-2 py-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground sm:px-3 sm:py-2">
                  {parentSortState.mode === "points"
                    ? "Words · points"
                    : parentSortState.mode === "alphabetical"
                      ? "Words · alphabetical"
                      : `${length} letters`}
                </h3>
                <MoveResultsTable>
                      {sectionGroups.map((group) => {
                        const key = `${analysis.dictionary}:${group.id}`;
                        const rank = ranks.get(group.id) ?? 0;
                        const isExpanded = expandedKey === key;
                        const isSelected = selectedRowKey === key;
                        const rawPlacements = placements[key] ?? [];
                        const rows = isExpanded
                          ? childRows(
                              rawPlacements,
                              childFilter,
                              parentFilter,
                              childScoreFilters,
                              childSortState,
                            )
                          : [];
                        return (
                          <Fragment key={key}>
                            <tr
                              onClick={() =>
                                (onSelectParent ?? onSelect)?.(
                                  group.bestMove,
                                  analysis,
                                  group,
                                )
                              }
                              data-analysis-selected={
                                isSelected ? "true" : undefined
                              }
                              className={`cursor-pointer border-t border-border transition-colors hover:bg-primary/5 ${rankRowClass(rank)} ${isSelected ? "ring-2 ring-inset ring-primary" : ""}`}
                            >
                              <td className="border-r border-border bg-inherit px-1 py-2 sm:px-3">
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  aria-label={`${isExpanded ? "Collapse" : "Expand"} placements for ${group.word}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onToggleGroup(analysis, group);
                                  }}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-primary/50 bg-primary/10 text-primary shadow-sm transition-colors hover:border-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:h-9 sm:w-9"
                                >
                                  {loadingKey === key ? (
                                    "…"
                                  ) : (
                                    <ChevronDown
                                      className={`h-3.5 w-3.5 transition-transform duration-200 sm:h-4 sm:w-4 ${isExpanded ? "rotate-180" : ""}`}
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              </td>
                              <td className="px-1.5 py-2 font-semibold sm:px-3">
                                <RankIndicator rank={rank} />
                              </td>
                              <td className="px-1.5 py-2 font-bold sm:px-3">
                                <span className="whitespace-nowrap">
                                  {group.word}
                                </span>
                                {(wordDictionaries.get(group.word) ?? 0) <
                                  preparedAnalyses.length && (
                                  <span className="mt-1 block w-fit rounded bg-amber-100 px-1.5 py-0.5 text-[10px] leading-tight text-amber-800">
                                    {analysis.dictionary} only
                                  </span>
                                )}
                              </td>
                              <td className="px-1.5 py-2 font-bold text-primary sm:px-3">
                                {group.bestMove.score}
                              </td>
                              <td className="px-1.5 py-2 align-top sm:px-3">
                                <UsedTiles
                                  tiles={group.bestMove.tiles}
                                  compact
                                />
                              </td>
                              <td className="px-1.5 py-2 sm:px-3">
                                {formatCoordinate(
                                  group.bestMove.row,
                                  group.bestMove.col,
                                )}{" "}
                                {group.bestMove.direction === "horizontal"
                                  ? "Across"
                                  : "Down"}
                              </td>
                              <td className="px-1.5 py-2 sm:px-3">
                                {group.placementCount}
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr
                                key={`${key}-detail`}
                                className="border-t border-primary/20 bg-primary/[0.03]"
                              >
                                <td colSpan={7} className="p-3 sm:p-4">
                                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <p className="text-xs font-bold uppercase tracking-wider text-primary">
                                        All placements
                                      </p>
                                      <p className="mt-1 text-xs text-muted-foreground">
                                        {group.word} · unranked detail
                                      </p>
                                    </div>
                                    <span className="text-xs font-semibold text-muted-foreground">
                                      {rows.length} shown
                                    </span>
                                  </div>
                                  {detailError && loadingKey === null && (
                                    <p
                                      role="alert"
                                      className="mb-3 rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700"
                                    >
                                      {detailError}
                                    </p>
                                  )}
                                  {loadingKey === key && (
                                    <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                                      Loading placements…
                                    </p>
                                  )}
                                  {!loadingKey && !rows.length && (
                                    <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                                      No placements match the active child
                                      filters.
                                    </p>
                                  )}
                                  {rows.length > 0 && (
                                    <div className="overflow-x-auto">
                                      <table className="w-full min-w-[520px] text-left text-[13px] sm:min-w-[620px] sm:text-sm">
                                        <thead className="text-xs text-muted-foreground">
                                          <tr>
                                            <th className="px-2 py-2">
                                              Points
                                            </th>
                                            <th className="px-2 py-2">
                                              Direction
                                            </th>
                                            <th className="px-2 py-2">
                                              Location
                                            </th>
                                            <th className="px-2 py-2">
                                              Used tiles
                                            </th>
                                            <th className="px-2 py-2">Hooks</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {rows.map((move) => (
                                            <tr
                                              key={moveKey(move)}
                                              data-analysis-selected={
                                                selectedRowKey ===
                                                `${key}:${moveKey(move)}`
                                                  ? "true"
                                                  : undefined
                                              }
                                              onClick={() =>
                                                onSelect?.(
                                                  move,
                                                  analysis,
                                                  group,
                                                )
                                              }
                                              className={`cursor-pointer border-t border-border hover:bg-primary/5 ${selectedRowKey === `${key}:${moveKey(move)}` ? "ring-2 ring-inset ring-primary" : ""}`}
                                            >
                                              <td className="px-2 py-2 font-bold text-primary">
                                                {move.score}
                                              </td>
                                              <td className="px-2 py-2">
                                                {move.direction === "horizontal"
                                                  ? "Across"
                                                  : "Down"}
                                              </td>
                                              <td className="px-2 py-2">
                                                {formatCoordinate(
                                                  move.row,
                                                  move.col,
                                                )}
                                              </td>
                                              <td className="px-2 py-2">
                                                <UsedTiles tiles={move.tiles} />
                                              </td>
                                              <td className="px-2 py-2">
                                                {hooks(move)}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                </MoveResultsTable>
              </div>
            ),
          )}
        </ResultSection>
      ))}
    </div>
  );
}

function placementLabel(move: Move): string {
  const direction = move.direction === "horizontal" ? "Across" : "Down";
  return `${formatCoordinate(move.row, move.col)} ${direction}`;
}

function MovePreviewButton({
  label,
  score,
  onClick,
  usedTiles,
  children,
}: {
  label: string;
  score: number;
  onClick: () => void;
  usedTiles?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid min-h-11 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <span className="min-w-0 break-words">{children}</span>
      <span className="whitespace-nowrap text-xs font-semibold tabular-nums">
        {score} pts
      </span>
      <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
        Preview
      </span>
      {usedTiles}
    </button>
  );
}

export function CompactSuggestionGroups({
  preparedAnalyses,
  childScoreFilters,
  childFilter,
  parentFilter,
  parentSortState,
  childSortState,
  expandedKey,
  placements,
  loadingKey,
  detailError,
  wordDictionaries,
  selectedRowKey,
  onSelect,
  onSelectParent,
  onToggleGroup,
}: Props) {
  return (
    <div className="space-y-2">
      {preparedAnalyses.map(({ analysis, groups, ranks }) => (
        <ResultSection key={analysis.dictionary} title={analysis.dictionary} compact>
          {!groups.length && (
            <p className="px-3 py-4 text-sm text-muted-foreground">
              No words match the current filters.
            </p>
          )}
          {groupSections(groups, parentSortState).map(
            ([length, sectionGroups]) => (
              <div key={length}>
                {length > 0 && (
                  <h4 className="bg-muted/30 px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                    {length} letters
                  </h4>
                )}
                <CompactResultHeader />
                <ul className="divide-y divide-border">
                  {sectionGroups.map((group) => {
                    const key = groupKey(analysis.dictionary, group);
                    const move = group.bestMove;
                    const rank = ranks.get(group.id) ?? 0;
                    const isExpanded = expandedKey === key;
                    const isLoading = loadingKey === key;
                    const position = placementLabel(move);
                    const rows = isExpanded
                      ? childRows(
                          placements[key] ?? [],
                          childFilter,
                          parentFilter,
                          childScoreFilters,
                          childSortState,
                        )
                      : [];

                    return (
                      <li key={key} className={rankRowClass(rank)}>
                        <CompactResultLine rank={rank} selected={selectedRowKey === key}>
                          <MovePreviewButton
                            label={`Preview ${group.word}, ${move.score} points, ${position}`}
                            score={move.score}
                            usedTiles={
                              <div className="col-span-3 hidden min-w-0 items-center gap-1 overflow-hidden pt-0.5 max-md:flex">
                                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                                  Used
                                </span>
                                <UsedTiles
                                  tiles={move.tiles}
                                  compact
                                  singleLine
                                />
                              </div>
                            }
                            onClick={() =>
                              (onSelectParent ?? onSelect)?.(
                                move,
                                analysis,
                                group,
                              )
                            }
                          >
                            <span className="block text-sm font-bold leading-tight">
                              {group.word}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {position}
                            </span>
                            {(wordDictionaries.get(group.word) ?? 0) <
                              preparedAnalyses.length && (
                              <span className="block text-[11px] text-muted-foreground">
                                {analysis.dictionary} only
                              </span>
                            )}
                          </MovePreviewButton>
                          {group.placementCount > 1 && (
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={`${isExpanded ? "Collapse" : "Expand"} placements for ${group.word}`}
                              title={`${group.placementCount} placements`}
                              onClick={() => onToggleGroup(analysis, group)}
                              className="inline-flex size-11 items-center justify-center gap-0.5 rounded-md text-xs font-semibold tabular-nums text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                            >
                              <span aria-hidden="true">
                                {group.placementCount}
                              </span>
                              <ChevronDown
                                aria-hidden="true"
                                className={`h-3.5 w-3.5 ${isExpanded ? "rotate-180" : ""}`}
                              />
                            </button>
                          )}
                        </CompactResultLine>
                        {isExpanded && (
                          <div className="border-t border-border bg-muted/30 px-2 py-2">
                            <p className="px-2 pb-1 text-xs font-semibold">
                              Placements for {group.word}
                            </p>
                            {isLoading && (
                              <p
                                role="status"
                                className="px-2 py-1 text-xs text-muted-foreground"
                              >
                                Loading placements…
                              </p>
                            )}
                            {detailError && !loadingKey && (
                              <p
                                role="alert"
                                className="px-2 py-1 text-xs font-medium text-destructive"
                              >
                                {detailError}
                              </p>
                            )}
                            {!loadingKey && !detailError && !rows.length && (
                              <p className="px-2 py-1 text-xs text-muted-foreground">
                                No placements match the current filters.
                              </p>
                            )}
                            {rows.length > 0 && (
                              <ul
                                aria-label={`Placements for ${group.word}`}
                                className="divide-y divide-border"
                              >
                                {rows.map((placement) => {
                                  const placementKey = moveKey(placement);
                                  const selected =
                                    selectedRowKey === `${key}:${placementKey}`;
                                  const location = placementLabel(placement);
                                  return (
                                    <li
                                      key={placementKey}
                                      data-analysis-selected={
                                        selected ? "true" : undefined
                                      }
                                      className={
                                        selected
                                          ? "ring-2 ring-inset ring-primary"
                                          : undefined
                                      }
                                    >
                                      <MovePreviewButton
                                        label={`Preview ${group.word} at ${location}, ${placement.score} points`}
                                        score={placement.score}
                                        onClick={() =>
                                          onSelect?.(placement, analysis, group)
                                        }
                                      >
                                        <span className="block text-xs font-semibold">
                                          {location}
                                        </span>
                                        <span className="block text-[11px] text-muted-foreground">
                                          Tiles{" "}
                                          {placement.tiles
                                            .map((tile) =>
                                              tile.blank
                                                ? `${tile.letter} (blank)`
                                                : tile.letter,
                                            )
                                            .join(" ")}
                                        </span>
                                        {placement.hooks.length > 0 && (
                                          <span className="block text-[11px] text-muted-foreground">
                                            Hooks {hooks(placement)}
                                          </span>
                                        )}
                                      </MovePreviewButton>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ),
          )}
        </ResultSection>
      ))}
    </div>
  );
}
