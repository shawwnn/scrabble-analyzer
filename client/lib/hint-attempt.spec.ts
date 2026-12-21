import type { AnalyzeResponse, DictionaryAnalysis } from "@shared/api";
import { expect, it } from "vitest";
import { checkHintAttempt, compareHintScore, scoreDraft, validateHintAttempt } from "./hint-attempt";

const tile = (letter: string, col: number, blank = false) => ({ letter, row: 7, col, blank });
const at = { board: [tile("A", 7), tile("T", 8)], rack: ["C", "?"] };

it("scores a played blank at zero without consuming the original rack", () => {
  const draft = [tile("C", 6), tile("S", 9, true)];
  expect(scoreDraft(at, draft)).toMatchObject({ status: "valid", words: ["CATS"], score: 5 });
  expect(at.rack).toEqual(["C", "?"]);
  expect(scoreDraft(at, [tile("C", 5)])?.status).toBe("invalid");
  expect(scoreDraft(at, [])?.status).toBe("unchanged");
});

it("rejects conflicting squares, unassigned blanks and unavailable tiles", () => {
  expect(scoreDraft(at, [tile("C", 7)])).toBeNull();
  expect(scoreDraft(at, [tile("C", 6), tile("S", 6, true)])).toBeNull();
  expect(scoreDraft(at, [tile("C", 15)])).toBeNull();
  expect(scoreDraft(at, [tile("?", 6, true)])).toBeNull();
  expect(scoreDraft(at, [tile("C", 6), tile("C", 9)])).toBeNull();
  expect(scoreDraft(at, [tile("Z", 6)])).toBeNull();
});

function section(dictionary: DictionaryAnalysis["dictionary"]): DictionaryAnalysis {
  return {
    dictionary, groups: [], suggestions: [], recommendation: null,
    totalWordGroups: 0, totalPlacements: 0, suggestionCountsByLength: {},
  };
}

const position: AnalyzeResponse = {
  ...section("CSW2024"), mode: "summary", board: at.board, rack: [..."CAT"],
  comparisons: [section("CSW2024"), section("NWL2023")],
};
const across = [..."CAT"].map((letter, i) => ({ letter, row: 6, col: 5 + i }));

it("requires CAT and its crossword TA to be legal together in an active dictionary", () => {
  const playableWords = { CSW2024: ["CAT"], NWL2023: ["TA"] };
  expect(validateHintAttempt({ ...position, playableWords }, across).status).toBe("invalid-word");
  playableWords.NWL2023.push("CAT");
  expect(validateHintAttempt({ ...position, playableWords }, across).status).toBe("valid");
  expect(validateHintAttempt({ ...position, comparisons: [], playableWords }, across).status).toBe("invalid-word");
});

it("distinguishes missing dictionary evidence from illegal and empty plays", () => {
  expect(validateHintAttempt(position, across).status).toBe("unverified");
  expect(validateHintAttempt(position, [tile("?", 6, true)]).status).toBe("blank");
  expect(validateHintAttempt(position, []).status).toBe("empty");
  expect(validateHintAttempt(position, [tile("Z", 6)]).status).toBe("invalid");
});

it("reports only the exact shortfall without revealing a word or a rank", () => {
  expect(compareHintScore(35, 43)).toEqual({
    status: "short", score: 35, gap: 8, message: "8 points short of the top 3.",
  });
  expect(compareHintScore(42, 43, 2).message).toBe("1 point short of the target.");
});

it("accepts a tie or higher score and keeps an absent cutoff distinct from zero", () => {
  expect(compareHintScore(43, 43)).toMatchObject({ status: "success", gap: 0 });
  expect(compareHintScore(48, 43)).toMatchObject({ status: "success", gap: 0 });
  expect(compareHintScore(0, 0).status).toBe("success");
  expect(compareHintScore(0, null)).toEqual({ status: "no-plays", message: "No playable words found." });
});

it("only declares no plays when every active dictionary returned an empty list", () => {
  expect(checkHintAttempt(position, across).status).toBe("unverified");
  expect(checkHintAttempt({ ...position, playableWords: { CSW2024: [] } }, across).status).toBe("unverified");
  const playableWords = { CSW2024: [], NWL2023: [] };
  expect(checkHintAttempt({ ...position, playableWords }, across).status).toBe("no-plays");
});
