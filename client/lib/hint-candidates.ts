import { getAnalysisComparisons } from "./analysis-comparisons";
import { compareMoves } from "@shared/compare-moves";
import type { AnalyzeResponse, DictionaryAnalysis, DictionaryName, Move } from "@shared/api";
import { getWordGroups } from "./suggestion-groups";

type Candidate = {
  move: Move;
  dictionaries: Set<DictionaryName>;
};

export function collectHintCandidates(analyses: DictionaryAnalysis[]): Candidate[] {
  const words = new Map<string, Candidate>();
  for (const analysis of analyses) {
    for (const { word, bestMove } of getWordGroups(analysis)) {
      const current = words.get(word);
      if (!current) {
        words.set(word, { move: bestMove, dictionaries: new Set([analysis.dictionary]) });
        continue;
      }
      current.dictionaries.add(analysis.dictionary);
      if (compareMoves(bestMove, current.move) < 0) current.move = bestMove;
    }
  }
  return [...words.values()];
}

export function rankHintCandidates(analyses: DictionaryAnalysis[]): Candidate[] {
  return collectHintCandidates(analyses)
    .sort((a, b) => compareMoves(a.move, b.move))
    .slice(0, 3);
}

/** Read an unfiltered Analyze summary. Labels describe returned results, not dictionary legality. */
export function selectHintCandidates(data: AnalyzeResponse) {
  const analyses = getAnalysisComparisons(data);
  const candidates = rankHintCandidates(analyses).map(({ move, dictionaries }) => {
    const names = [...dictionaries];
    const label = analyses.length > 1 && names.length === 1 ? `${names[0]} only` : null;
    return { move, dictionaries: names, label };
  });
  const cutoff = candidates[candidates.length - 1]?.move.score ?? null;
  return { candidates, cutoff };
}
