import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { ForesightRequest } from "@shared/foresight";
import { standardTileDistribution } from "../../shared/tiles";
import { createDictionary, loadDictionary } from "./dictionary";
import {
  generateForesightCurrentMoves,
  searchForesightScenarios,
  searchForesightScenariosProgressively,
} from "./foresight-search";

const candidate = {
  word: "R",
  wordLength: 1,
  row: 7,
  col: 7,
  direction: "horizontal",
  score: 1,
  tiles: [{ row: 7, col: 7, letter: "R" }],
  leftoverRack: ["A", "A", "A", "A", "A", "A"],
} as any;

describe("searchForesightScenarios", () => {
  it("returns a connected future move for a physical draw", () => {
    const input: ForesightRequest = {
      board: [],
      rack: ["R", "A", "A", "A", "A", "A", "A"],
      dictionary: "CSW2024",
      candidates: [candidate],
      bag: ["E"],
      maxDrawTiles: 1,
    };
    const result = searchForesightScenarios(input, createDictionary(["RE"]), [
      candidate,
    ]);

    expect(result.status).toBe("ready");
    expect(result.scenarios[0]).toMatchObject({
      favorableTiles: ["E"],
      futureMove: { word: "RE" },
      drawProbability: 1,
      probabilityStatus: "calculated",
      expectedFutureScore: 2,
      rankingScore: 3,
      responseStatus: "not-modeled",
    });
  });

  it("uses a supplied intervening response board when provided", () => {
    const result = searchForesightScenarios(
      {
        board: [],
        rack: ["R", "A", "A", "A", "A", "A", "A"],
        dictionary: "CSW2024",
        candidates: [{ ...candidate, bingo: true, leftoverRack: [] }],
        bag: [],
        maxDrawTiles: 7,
        interveningResponse: {
          ...candidate,
          word: "A",
          tiles: [{ row: 6, col: 7, letter: "A" }],
          leftoverRack: [],
        },
      },
      createDictionary(["RE"]),
      [{ ...candidate, word: "A", bingo: true, leftoverRack: [] }],
    );

    expect(result.scenarios[0]?.responseStatus).toBe("provided");
  });

  it("keeps a full-rack discovery candidate without a future draw", () => {
    const result = searchForesightScenarios(
      {
        board: [],
        rack: ["H", "I", "E", "R", "O", "D", "U"],
        dictionary: "CSW2024",
        candidates: [
          {
            ...candidate,
            word: "HIERODULE",
            score: 64,
            bingo: true,
            leftoverRack: [],
          },
        ],
        bag: [],
        maxDrawTiles: 2,
      },
      createDictionary(["RE"]),
      [
        {
          ...candidate,
          word: "HIERODULE",
          score: 64,
          bingo: true,
          leftoverRack: [],
        },
      ],
    );

    expect(result.scenarios[0]).toMatchObject({
      futureMove: null,
      favorableTiles: [],
      drawProbability: 1,
      rankingScore: 64,
    });
  });

  it("returns the five highest-ranked unique current words", () => {
    const result = searchForesightScenarios(
      {
        board: [],
        rack: ["R", "A", "A", "A", "A", "A", "A"],
        dictionary: "CSW2024",
        candidates: [],
        bag: [],
      },
      createDictionary(["RE"]),
      Array.from({ length: 6 }, (_, index) => ({
        ...candidate,
        word: `R${index}`,
        bingo: true,
        leftoverRack: [],
      })),
    );
    expect(result.status).toBe("ready");
    expect(result.candidateGroups).toHaveLength(5);
  });

  it("ranks the IVY fixture's leave-supported TIVY above drawn JIVY", () => {
    const fixture = JSON.parse(
      readFileSync(
        new URL(
          "../gameplay-references/single-turn/foresight-incidents/foresight-defensive-ivy-live-hooks.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const board = Object.entries(fixture.occupied_tiles).map(
      ([coordinate, letter]) => ({
        row: Number(coordinate.slice(1)) - 1,
        col: coordinate.charCodeAt(0) - 65,
        letter: String(letter),
      }),
    );
    const remainingCounts = { ...standardTileDistribution };
    for (const letter of [
      ...Object.values(fixture.occupied_tiles),
      ...fixture.rack,
    ]) {
      remainingCounts[letter] -= 1;
    }
    const bag = Object.entries(remainingCounts).flatMap(([letter, count]) =>
      Array.from({ length: count }, () => letter),
    );
    const input: ForesightRequest = {
      board,
      rack: fixture.rack,
      dictionary: "CSW2024",
      candidates: [],
      bag,
      maxDrawTiles: 7,
    };
    const dictionary = createDictionary([
      "MOUTH",
      "MICKY",
      "ICKY",
      "IVY",
      "MOUTHY",
      "TIVY",
      "JIVY",
    ]);
    const currentMoves = generateForesightCurrentMoves(input, dictionary);
    const ivy = currentMoves.find((move) => move.word === "IVY");

    expect(ivy?.leftoverRack).toEqual(["L", "B", "T", "R"]);
    expect(currentMoves.length).toBeGreaterThan(input.candidates?.length ?? 0);
    expect(
      searchForesightScenarios(input, dictionary).candidateGroups?.some(
        (group) => group.currentMove.word === "IVY",
      ),
    ).toBe(true);

    const result = searchForesightScenarios(input, dictionary, [ivy!]);
    const ivyGroup = result.candidateGroups?.find(
      (group) => group.currentMove.word === "IVY",
    );
    const ivyBranches = ivyGroup?.branches ?? [];
    expect(
      ivyBranches.slice(0, 2).map(({ futureMove }) => futureMove?.word),
    ).toEqual(["TIVY", "JIVY"]);
    expect(ivyGroup?.branches[0]).toMatchObject({
      requiredDrawCount: 0,
      missingLetters: [],
      drawProbability: 1,
    });
    expect(ivyGroup?.branches[1]).toMatchObject({
      requiredDrawCount: 1,
      missingLetters: ["J"],
    });
    expect(ivyGroup?.branches[1]?.drawProbability).toBeGreaterThan(0);
    expect(ivyGroup?.branches[1]?.drawProbability).toBeLessThan(1);

    const emptyBagInput = { ...input, bag: [] };
    const emptyBagResult = searchForesightScenarios(emptyBagInput, dictionary, [
      ivy!,
    ]);
    expect(
      emptyBagResult.candidateGroups?.[0]?.branches.map(
        ({ futureMove }) => futureMove?.word,
      ),
    ).toContain("TIVY");
    expect(
      emptyBagResult.candidateGroups?.[0]?.branches.some(
        ({ futureMove }) => futureMove?.word === "JIVY",
      ),
    ).toBe(false);
  });

  it("finds the IVY fixture's legal current and future words in CSW2024", () => {
    const fixture = JSON.parse(
      readFileSync(
        new URL(
          "../gameplay-references/single-turn/foresight-incidents/foresight-defensive-ivy-live-hooks.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const board = Object.entries(fixture.occupied_tiles).map(
      ([coordinate, letter]) => ({
        row: Number(coordinate.slice(1)) - 1,
        col: coordinate.charCodeAt(0) - 65,
        letter: String(letter),
      }),
    );
    const input: ForesightRequest = {
      board,
      rack: fixture.rack,
      dictionary: "CSW2024",
      candidates: [],
      bag: [],
    };
    const dictionary = loadDictionary("CSW2024");
    const moves = generateForesightCurrentMoves(input, dictionary);
    const ivy = moves.find((move) => move.word === "IVY");

    expect(ivy).toBeDefined();
    expect(ivy?.leftoverRack).toEqual(["L", "B", "T", "R"]);
    const result = searchForesightScenarios(input, dictionary, [ivy!]);
    expect(
      result.candidateGroups?.[0]?.branches.map(
        ({ futureMove }) => futureMove?.word,
      ),
    ).toContain("TIVY");

    const fullSearch = searchForesightScenarios(input, dictionary);
    expect(fullSearch.candidateGroups?.length).toBeLessThanOrEqual(5);
    expect(fullSearch.candidateGroups?.length).toBeGreaterThan(0);
    expect(
      new Set(
        fullSearch.candidateGroups?.map(({ currentMove }) => currentMove.word),
      ).size,
    ).toBe(fullSearch.candidateGroups?.length);
  }, 15_000);
});

it("keeps natural and blank refill points separate", () => {
  const result = searchForesightScenarios(
    {
      board: [], rack: ["R", "A", "A", "A", "A", "A", "A"],
      dictionary: "CSW2024", candidates: [candidate], bag: ["E", "?"],
    },
    createDictionary(["RE"]),
    [candidate],
  );
  expect(result.scenarios[0]).toMatchObject({
    favorableTiles: ["E"],
    drawPathProbability: 0.5,
    drawProbability: 1,
    expectedFutureScore: 1,
    alternateDraws: [{ tiles: ["?"], probability: 0.5, futureScore: 1 }],
  });
});

it("keeps different directions for the same continuation separate", () => {
  const result = searchForesightScenarios(
    { board: [], rack: ["R"], dictionary: "CSW2024", bag: ["E"] },
    createDictionary(["RE"]),
    [candidate],
  );
  const directions = result.scenarios.map((s) => s.futureMove?.direction);
  expect(new Set(directions)).toEqual(new Set(["horizontal", "vertical"]));
});

it("permits existing mismatches only by request and still validates new words", () => {
  const dictionary = createDictionary(["AT", "ATE"]);
  const board = [..."YOG"].map((letter, col) => ({ letter, row: 7, col: col + 5 }));
  const request: ForesightRequest = {
    board, rack: ["A", "T", "E"], bag: [], dictionary: "CSW2024",
  };
  expect(generateForesightCurrentMoves(request, dictionary)).toEqual([]);
  const allowed = { ...request, allowInvalidBoardWords: true };
  expect(generateForesightCurrentMoves(allowed, dictionary)).toEqual([]);
  const playable = createDictionary(["AT", "ATE", "GO", "GOT"]);
  expect(generateForesightCurrentMoves({ ...allowed, rack: ["O", "T"] }, playable).length).toBeGreaterThan(0);
});

it("streams the exact selected placement first and retains it when the leaders change", async () => {
  const dictionary = createDictionary(["AT", "TA", "ATE", "EAT", "TEA", "ETA", "AE", "ET"]);
  const input: ForesightRequest = {
    scope: "expanded", board: [], rack: ["A", "T", "E", "A", "T"], bag: ["E"], dictionary: "CSW2024",
  };
  const moves = generateForesightCurrentMoves(input, dictionary);
  const selected = moves[moves.length - 1];
  const progress: number[] = [];
  const result = await searchForesightScenariosProgressively(
    { ...input, candidates: [selected] }, dictionary, (update) => {
      if (!update.progress?.completedCurrentPlays) return;
      expect(update.selectedGroup?.currentMove).toEqual(selected);
      progress.push(update.progress.completedCurrentPlays);
    },
  );
  expect(progress[0]).toBe(1);
  expect(progress.length).toBeGreaterThan(1);
  expect(result.selectedGroup?.currentMove).toEqual(selected);
  expect(result.progress?.completedCurrentPlays).toBe(moves.length);
});
