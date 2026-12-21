import { expect, it } from "vitest";
import { analyzeBoard } from "../../server/lib/analyze";
import { createDictionary } from "../../server/lib/dictionary";
import { selectHintCandidates } from "./hint-candidates";
import {
  buildHintClues, crosswordClues, hookClues, locationClues, premiumClues, tileBonusClues, wordClues,
} from "./hint-clues";

it("builds a consistent sequence from an Analyze summary without leaking the ranked words", () => {
  const board = [{ row: 7, col: 7, letter: "A" }, { row: 7, col: 8, letter: "T" }];
  const rack = [..."CRESBOD"];
  const dictionary = createDictionary(["AT", "CATS", "BATS", "RATS", "RATED", "CATER", "COAT", "BOAT"]);
  const result = analyzeBoard(board, rack, dictionary, { mode: "summary" });
  const selection = selectHintCandidates({
    ...result, board, rack, dictionary: "CSW2024", comparisons: [], mode: "summary",
  });
  expect(selection.candidates).toHaveLength(3);
  const original = structuredClone(selection);
  const clues = buildHintClues(board, selection.candidates);
  expect(clues.length).toBeGreaterThan(0);
  expect(clues.length).toBeLessThanOrEqual(4);
  expect(selection).toEqual(original);
  expect(selection.cutoff).toBe(result.groups[2].bestMove.score);

  const consistent = selection.candidates.some(({ move }) => {
    const supported = [
      ...crosswordClues(move, board), ...hookClues(move, board), ...premiumClues(move, board),
      ...locationClues(move, board), ...wordClues(move), ...tileBonusClues(move, board),
    ];
    return clues.every(clue => supported.includes(clue));
  });
  expect(consistent).toBe(true);
  for (const clue of clues) {
    expect(clue).not.toMatch(/\b(?:[A-O]\d{1,2}|\d{1,2}[A-O])\b/i);
    for (const { move } of selection.candidates) {
      expect(clue.toUpperCase()).not.toContain(move.word);
    }
  }
});
