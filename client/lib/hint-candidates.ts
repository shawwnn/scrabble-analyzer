import type { DictionaryAnalysis, DictionaryName, Move } from "@shared/api";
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
      if (bestMove.score > current.move.score) current.move = bestMove;
    }
  }
  return [...words.values()];
}
