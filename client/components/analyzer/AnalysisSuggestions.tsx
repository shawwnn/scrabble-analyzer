import { useMemo, type ReactNode } from "react";
import type {
  AnalyzeResponse,
  DictionaryAnalysis,
  DictionaryName,
  Move,
  MoveRecommendation,
} from "@shared/api";
import SuggestionList from "@/components/analyzer/SuggestionList";
import { deriveFutureWordBag } from "@/lib/future-word-bag";
import type { FilterGroupsOptions, TargetedMoveFilter } from "@/lib/suggestion-filtering";

import type {
  ActiveSuggestionPlacement,
  SuggestionSelection,
} from "@/lib/suggestion-groups";

type Props = {
  data: AnalyzeResponse;
  viewKey?: string;
  compact?: boolean;
  emptyAction?: ReactNode;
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
  onFilterRestored?: (recommendation: MoveRecommendation | null) => void;
  futureBag?: string[];
  futureRack?: string[];
};

export function getAnalysisComparisons(
  data: AnalyzeResponse,
): DictionaryAnalysis[] {
  return data.comparisons.length ? data.comparisons : [data];
}

export function getAnalysisWarnings(analyses: DictionaryAnalysis[]): string[] {
  return [...new Set(analyses.flatMap((analysis) => analysis.warnings ?? []))];
}

export default function AnalysisSuggestions({
  data,
  viewKey,
  compact,
  emptyAction,
  onSelect,
  activePlacement,
  onLoadPlacements,
  onFilterGroups,
  onFilterCleared,
  onFilterRestored,
  futureBag,
  futureRack,
}: Props) {
  const rack = futureRack ?? data.rack;
  const analyses = useMemo(() => getAnalysisComparisons(data), [data]);
  const warnings = useMemo(() => getAnalysisWarnings(analyses), [analyses]);
  const hasSuggestions = analyses.some(
    (analysis) => analysis.groups.length > 0 || analysis.suggestions.length > 0,
  );

  return (
    <div className="space-y-2 sm:space-y-4">
      {warnings.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-bold">Dictionary warning</p>
          <p className="mt-1 leading-6">
            Analysis continued with board words that are missing from one or
            more selected dictionaries. Some valid words may not appear in the
            results.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      <SuggestionList
        analyses={analyses}
        rack={data.rack}
        futureRack={rack}
        futureBag={futureBag ?? deriveFutureWordBag(data.board, rack)}
        sequenceExample={data.sequenceExample}
        hasSuggestions={hasSuggestions}
        emptyAction={emptyAction}
        sourceKey={JSON.stringify([data.board, data.rack, analyses.map((item) => item.dictionary)])}
        viewKey={viewKey}
        compact={compact}
        onSelect={onSelect}
        activePlacement={activePlacement}
        onLoadPlacements={onLoadPlacements}
        onFilterGroups={onFilterGroups}
        onFilterCleared={onFilterCleared}
        onFilterRestored={onFilterRestored}
      />
    </div>
  );
}
