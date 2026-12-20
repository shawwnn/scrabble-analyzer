import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AnalyzeErrorResponse, AnalyzeResponse } from "@shared/api";
import { createServer } from "../index";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "analyze-route-"));
  writeFileSync(path.join(directory, "CSW2024.txt"), "('RE', 2, 1.0)\n('REP', 3, 1.0)\n('JO', 2, 1.0)\n('ZE', 2, 1.0)\n('ZO', 2, 1.0)\n('REPAINTED', 9, 1.0)\n('JOINERSA', 8, 1.0)\n");
  writeFileSync(path.join(directory, "NWL2023.txt"), "RE\nREP\nJO\nREPAINTED\nJOINERSA\n");
  vi.stubEnv("DICTIONARY_DIR", directory);
  server = createServer().listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function post(body: unknown) {
  return fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function postPlacements(body: unknown) {
  return fetch(`${baseUrl}/api/analyze/placements`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/analyze", () => {
  it("suggests a valid two-letter example from the current rack", async () => {
    const jo = await post({ board: [], rack: [..."JRERNIO"] });
    expect(((await jo.json()) as AnalyzeResponse).sequenceExample).toBe("JO");

    const zo = await post({ board: [], rack: [..."ZYGOTES"] });
    expect(((await zo.json()) as AnalyzeResponse).sequenceExample).toBe("ZO");

    const unavailable = await post({ board: [], rack: [..."ZYGOTES"], dictionary: "NWL2023" });
    expect(((await unavailable.json()) as AnalyzeResponse).sequenceExample).not.toBe("ZO");
  });

  it("returns the bingo recommendation for a valid board and rack", async () => {
    const response = await post({
      board: [
        { row: 7, col: 6, letter: "R" },
        { row: 7, col: 7, letter: "E" },
      ],
      rack: ["P", "A", "I", "N", "T", "E", "D"],
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("server-timing")).toContain("total;");
    expect(Number(response.headers.get("x-analyzer-response-bytes"))).toBeGreaterThan(0);
    const body = (await response.json()) as AnalyzeResponse;
    expect(body.dictionary).toBe("CSW2024");
    expect(body.mode).toBe("summary");
    expect(body.groups[0]).toMatchObject({ word: "REPAINTED", placementCount: 1 });
    expect(body.recommendation).toMatchObject({ word: "REPAINTED", bingo: true, score: 89 });
    expect(body.suggestions[0]).toMatchObject({ word: "REPAINTED", bingo: true, score: 89 });
  });

  it("accepts a multi-letter contains filter", async () => {
    const response = await post({
      board: [
        { row: 7, col: 6, letter: "R" },
        { row: 7, col: 7, letter: "E" },
      ],
      rack: ["P", "A", "I", "N", "T", "E", "D"],
      filter: { contains: "DPR" },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as AnalyzeResponse;
    expect(body.groups.map(({ word }) => word)).toContain("REPAINTED");
  });

  it("accepts the blank-tile marker in a contains filter", async () => {
    const response = await post({
      board: [],
      rack: ["?", "E"],
      filter: { contains: "?" },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as AnalyzeResponse;
    expect(body.groups.map(({ word }) => word)).toContain("RE");
  });

  it("finds a legal eight-letter move only when one board letter is allowed", async () => {
    const request = {
      board: [{ row: 7, col: 7, letter: "A" }],
      rack: [..."JOINERS"],
      filter: { sequence: "JO", extraBoardLetters: 1 },
    };
    const found = (await (await post(request)).json()) as AnalyzeResponse;
    expect(found.groups.map((group) => group.word)).toContain("JOINERSA");
    expect(found.groups.find((group) => group.word === "JOINERSA")?.bestMove.bingo).toBe(true);

    const tooShort = (await (await post({ ...request, filter: { sequence: "JO", extraBoardLetters: 0 } })).json()) as AnalyzeResponse;
    expect(tooShort.groups.map((group) => group.word)).not.toContain("JOINERSA");
    const noBoard = (await (await post({ ...request, board: [] })).json()) as AnalyzeResponse;
    expect(noBoard.groups.map((group) => group.word)).not.toContain("JOINERSA");
  });

  it("requires exact sequence letters from the rack", async () => {
    const response = await post({ board: [], rack: [..."JOINERS"], filter: { sequence: "JA", extraBoardLetters: 2 } });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("rack");
  });

  it("returns scored sequence moves using existing board letters outside the sequence", async () => {
    const response = await post({
      board: [
        { row: 7, col: 5, letter: "R" }, { row: 7, col: 6, letter: "E" },
        { row: 7, col: 7, letter: "P" },
      ],
      rack: [..."AINTED"],
      filter: { sequence: "AI", extraBoardLetters: 14 },
      groupSort: { mode: "points", direction: "descending" },
    });
    expect(response.status).toBe(200);
    const body = await response.json() as AnalyzeResponse;
    expect(body.groups.find((group) => group.word === "REPAINTED")?.bestMove).toMatchObject({
      word: "REPAINTED", rackTilesUsed: 6, row: 7, col: 5,
    });
  });

  it("returns all placements for one selected word", async () => {
    const response = await postPlacements({
      board: [],
      rack: ["R", "E"],
      dictionary: "CSW2024",
      word: "RE",
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ mode: "placements", dictionary: "CSW2024", word: "RE" });
    expect(body.placements.length).toBeGreaterThan(0);
    expect(body.placements.every((move: { word: string }) => move.word === "RE")).toBe(true);
    expect(body.totalPlacements).toBe(body.placements.length);
  });

  it("rejects a selected word with no legal placements", async () => {
    const response = await postPlacements({
      board: [],
      rack: ["R", "E"],
      dictionary: "CSW2024",
      word: "ZZZ",
    });
    expect(response.status).toBe(404);
    expect((await response.json()).error).toContain("ZZZ");
  });

  it("rejects a rack with more than seven tiles", async () => {
    const response = await post({ board: [], rack: ["A", "B", "C", "D", "E", "F", "G", "H"] });
    expect(response.status).toBe(400);
    const body = (await response.json()) as AnalyzeErrorResponse;
    expect(body.issues?.length).toBeGreaterThan(0);
  });

  it("returns side-by-side results when both dictionaries are requested", async () => {
    const response = await post({
      board: [],
      rack: ["R", "E", "P", "A", "I", "N", "T"],
      dictionaries: ["CSW2024", "NWL2023"],
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as AnalyzeResponse;
    expect(body.comparisons.map(({ dictionary }) => dictionary)).toEqual(["CSW2024", "NWL2023"]);
  });

  it("reports a missing word list as unavailable", async () => {
    const previous = process.env.DICTIONARY_DIR;
    vi.stubEnv("DICTIONARY_DIR", mkdtempSync(path.join(tmpdir(), "missing-dict-")));
    try {
      const response = await post({ board: [], rack: ["A"], dictionary: "NWL2023" });
      expect(response.status).toBe(503);
    } finally {
      vi.stubEnv("DICTIONARY_DIR", previous);
    }
  });
});

it("isolates quick and expanded Foresight cache entries and preserves the selected placement", async () => {
  const position = { board: [], rack: [..."REP"], dictionary: "CSW2024" };
  const analysis = (await (await post(position)).json()) as AnalyzeResponse;
  const selected = analysis.suggestions.find((move) => move.word === "RE")!;
  expect(selected).toBeDefined();

  async function run(scope: string, candidates = [selected]) {
    const response = await fetch(`${baseUrl}/api/foresight`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...position, candidates, scope, bag: ["P"] }),
    });
    expect(response.ok).toBe(true);
    const events = (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
    const final = events.pop();
    expect(final.type).toBe("complete");
    return final.response;
  }

  const quick = await run("quick");
  expect(quick.cacheHit).toBe(false);
  expect(quick.candidateGroups[0].currentMove).toMatchObject({ word: "RE", leftoverRack: ["P"] });
  expect((await run("quick")).cacheHit).toBe(true);
  expect((await run("quick", analysis.suggestions)).cacheHit).toBe(false);
  const expanded = await run("expanded");
  expect(expanded.cacheHit).toBe(false);
  expect(expanded.progress.totalCurrentPlays).toBeGreaterThan(quick.progress.totalCurrentPlays);
});

it("returns one deduplicated word list per requested dictionary only for unfiltered analysis", async () => {
  const request = { board: [], rack: [..."ZORE"], dictionaries: ["CSW2024", "NWL2023"] };
  const body: AnalyzeResponse = await (await post(request)).json();
  expect(body.playableWords).toEqual({ CSW2024: ["RE", "ZE", "ZO"], NWL2023: ["RE"] });
  expect(body).not.toHaveProperty("allMoves");
  expect(body.comparisons[0]).not.toHaveProperty("playableWords");
  const filtered = await post({ ...request, filter: { contains: "Z" } });
  expect(filtered.status).toBe(200);
  expect(await filtered.json()).not.toHaveProperty("playableWords");
});
