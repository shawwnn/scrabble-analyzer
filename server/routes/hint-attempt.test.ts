import type { Request, Response } from "express";
import { expect, it, vi } from "vitest";
import type { AnalyzeResponse } from "@shared/api";
import { validateHintAttempt } from "../../client/lib/hint-attempt";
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
  expect(validateHintAttempt(data, attempt("RAIN"))).toEqual({ status: "valid", score: 8 });
  expect(validateHintAttempt(data, attempt("RIAN"))).toEqual({ status: "invalid" });
});
