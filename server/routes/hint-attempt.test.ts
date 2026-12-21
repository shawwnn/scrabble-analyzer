import { manualHintPosition, markRackDraft } from "../../client/lib/manual-hint-position";
import type { Request, Response } from "express";
import { expect, it, vi } from "vitest";
import type { AnalyzeResponse } from "@shared/api";
import { checkHintAttempt, validateHintAttempt } from "../../client/lib/hint-attempt";
import { selectHintCandidates } from "../../client/lib/hint-candidates";
import { advanceHint, buildHintClues } from "../../client/lib/hint-clues";
import { handleAnalyze } from "./analyze";

it("checks RAIN and RIAN against the same unfiltered TRAINER summary", () => {
  const body = { board: [], rack: [..."TRAINER"], dictionaries: ["CSW2024", "NWL2023"] };
  const send = vi.fn();
  const response = { setHeader: vi.fn(), type: vi.fn().mockReturnThis(), send };
  handleAnalyze({ body } as Request, response as unknown as Response, vi.fn());
  expect(send).toHaveBeenCalledOnce();
  const data: AnalyzeResponse = JSON.parse(send.mock.calls[0][0]);
  const attempt = (word: string) => [...word].map((letter, i) => ({ row: 7, col: 7 + i, letter }));
  const displayed = data.comparisons.flatMap(section => section.groups.map(group => group.word));
  expect(displayed).not.toContain("RAIN");
  expect(data.foresightCandidates?.some(move => move.word === "RAIN")).toBe(false);
  expect(validateHintAttempt(data, attempt("RAIN"))).toEqual({ status: "valid", score: 8, word: "RAIN" });
  expect(validateHintAttempt(data, attempt("RIAN"))).toEqual({ status: "invalid-word" });

  const draft = attempt("RAIN");
  const original = structuredClone({ data, draft });
  const { candidates, cutoff } = selectHintCandidates(data);
  const before = checkHintAttempt(data, draft);
  expect(before).toMatchObject({ message: expect.stringContaining("RAIN · 8 pts · ") });
  expect(before).toMatchObject({ status: "short", gap: cutoff - 8 });
  expect(checkHintAttempt(data, attempt("RIAN"))).toEqual({ status: "invalid-word" });

  const clues = buildHintClues(data.board, candidates);
  expect(clues.length).toBeGreaterThan(0);
  expect(advanceHint(clues, 0).unlocked).toBe(1);
  const recap = advanceHint(clues, clues.length);
  expect(checkHintAttempt(data, draft)).toEqual(before);
  expect(advanceHint(clues, recap.unlocked)).toEqual(recap);
  expect(checkHintAttempt(data, candidates[2].move.tiles).status).toBe("success");
  expect({ data, draft }).toEqual(original);
  expect(send).toHaveBeenCalledOnce();
});

it("checks REJOINS down H2–H8 as a preview or an unsubmitted JOINERS rack play", () => {
  const tiles = [..."REJOINS"].map((letter, i) => ({ row: 1 + i, col: 7, letter }));
  const draft = Object.fromEntries(tiles.map(({ row, letter }) =>
    [`${row},7`, markRackDraft({ letter, points: letter === "J" ? 8 : 1 })],
  ));
  const empty = manualHintPosition({}, "JOINERS");
  const preview = manualHintPosition({}, "JOINERS", false, tiles);
  const played = manualHintPosition(draft, "");
  expect(preview.request).toEqual(empty.request);
  const send = vi.fn();
  const response = { setHeader: vi.fn(), type: vi.fn().mockReturnThis(), send };
  handleAnalyze({ body: empty.request } as Request, response as unknown as Response, vi.fn());
  const data: AnalyzeResponse = JSON.parse(send.mock.calls[0][0]);
  const { candidates } = selectHintCandidates(data);
  expect(buildHintClues(data.board, candidates)).toEqual([
    "Can you reach a double letter?", "Can you use all seven tiles?", "Can you double your J?",
  ]);
  expect(checkHintAttempt(data, empty.tiles).status).toBe("empty");
  for (const attempt of [played, preview]) {
    expect(checkHintAttempt(data, attempt.tiles)).toMatchObject({
      status: "success", message: "REJOINS · 94 pts · Top 3 ✓",
    });
  }
  const other = [{ row: 7, col: 7, letter: "J" }];
  expect(manualHintPosition(draft, "", false, other).tiles).toEqual(other);
  expect(manualHintPosition(draft, "").tiles).toEqual(tiles);
  expect(send).toHaveBeenCalledOnce();
});
