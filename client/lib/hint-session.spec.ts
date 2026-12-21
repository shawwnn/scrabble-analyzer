import { gameHintPosition } from "./game-hint-position";
import { manualHintPosition, markRackDraft } from "./manual-hint-position";
import type { AnalyzeResponse } from "@shared/api";
import { analyzeBoard } from "../../server/lib/analyze";
import { createDictionary } from "../../server/lib/dictionary";
import { clearSharedAnalysisCache } from "./shared-analysis-cache";
import { beforeEach, expect, it, vi } from "vitest";
import { HintSession } from "./hint-session";
import { initialAnalysis, loadInitialAnalysis } from "./initial-analysis";
import { requestAnalysis } from "./analyze-api";

vi.mock("./analyze-api", () => ({ requestAnalysis: vi.fn() }));
const rack = [..."CATS"];
const request = initialAnalysis([], rack);
const position = { request, tiles: [], turn: "one" };
const result = analyzeBoard([], rack, createDictionary(["CATS"]), { mode: "summary" });
const data: AnalyzeResponse = {
  ...result, rack, board: [], dictionary: "CSW2024", comparisons: [], mode: "summary",
  playableWords: { CSW2024: ["CATS"] },
};
const api = vi.mocked(requestAnalysis);
beforeEach(() => {
  clearSharedAnalysisCache();
  api.mockReset().mockResolvedValue(data);
});

it("drops old responses and errors across turns and unmount", async () => {
  const session = new HintSession();
  session.update(position);
  vi.mocked(requestAnalysis).mockRejectedValueOnce(Error("obsolete"));
  const old = session.analyze();
  session.update({ ...position, turn: "two" });
  session.update(position);
  expect(await old).toBeNull();
});

it("permits retries but discards a success when the active override changes or the session ends", async () => {
  const session = new HintSession();
  session.update(position);
  api.mockRejectedValueOnce(Error("offline"));
  await expect(session.analyze()).rejects.toThrow("offline");
  const old = session.analyze();
  session.update({ ...position, request: initialAnalysis([], rack, true) });
  expect(await old).toBeNull();
  expect(await session.analyze()).toBe(data);
  expect(api).toHaveBeenCalledTimes(3);
  const pending = session.analyze();
  session.update(null);
  expect(await pending).toBeNull();
});

it("shares a search without consuming an extra hint or exposing results", async () => {
  const session = new HintSession();
  session.update({ ...position, tiles: data.groups[0].bestMove.tiles });
  const [check, first, duplicate] = await Promise.all([session.check(), session.hint(), session.hint()]);
  expect(check.status).toBe("success");
  expect(first).toEqual({ unlocked: 1, messages: ["Think of a 4-letter word."], hasPlays: true });
  expect(duplicate).toBeNull();
  expect(await session.analyze()).toBe(data);
  expect(api).toHaveBeenCalledOnce();
  const old = session.check();
  session.update(position);
  expect(await old).toBeNull();
});

it("restores after refresh and shuffle but resets on board, rack, turn or dictionary changes", async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: storage.get.bind(storage), setItem: storage.set.bind(storage), removeItem: storage.delete.bind(storage),
  });
  try {
    const original = new HintSession("manual");
    original.update(position);
    await original.hint();
    expect([...storage.values()][0]).not.toContain("playableWords");
    for (const changed of [
      { ...position, turn: "two" },
      { ...position, request: initialAnalysis([], ["B"]) },
      { ...position, request: initialAnalysis([{ row: 7, col: 7, letter: "B" }], rack) },
      { ...position, request: { ...request, dictionaries: request.dictionaries.slice(0, 1) } },
    ]) {
      const refreshed = new HintSession("manual");
      refreshed.update({ ...position, request: initialAnalysis([], [...rack].reverse()) });
      await refreshed.check();
      await refreshed.analyze();
      expect(refreshed.unlockedCount).toBe(1);
      refreshed.update(changed);
      expect(refreshed.unlockedCount).toBe(0);
      await original.hint();
    }
    original.reset();
    original.update(position);
    expect(original.unlockedCount).toBe(0);
    expect(storage.size).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("keeps TRAIN tentative through a setup edit, resets clues and checks against the revised board", async () => {
  const session = new HintSession();
  const draft = Object.fromEntries([..."TRAIN"].map((letter, i) => [
    `7,${2 + i}`, markRackDraft({ letter, points: 1 }),
  ]));
  const setup = { letter: "S", points: 1 };
  const updated = { ...draft, "7,7": setup };
  const first = manualHintPosition({}, "TRAINER");
  const edited = manualHintPosition(updated, "ER");
  const original = analyzeBoard([], [..."TRAINER"], createDictionary(["TRAIN"]), { mode: "summary" });
  api.mockResolvedValueOnce({ ...data, ...original, rack: [..."TRAINER"] });
  session.update(first);
  await session.hint();
  session.update(manualHintPosition(draft, "ER"));
  expect(session.unlockedCount).toBe(1);
  expect(await session.analyze()).toMatchObject({ rack: [..."TRAINER"] });
  expect(api).toHaveBeenCalledOnce();

  session.update(edited);
  expect(session.unlockedCount).toBe(0);
  expect(edited.tiles.map(tile => tile.letter).join("")).toBe("TRAIN");
  expect(edited.request.board).toEqual([{ row: 7, col: 7, letter: "S" }]);
  expect([...edited.request.rack].sort()).toEqual([..."TRAINER"].sort());
  expect(updated["7,7"]).toBe(setup);
  const revised = analyzeBoard(edited.request.board, [..."TRAINER"], createDictionary(["TRAINS"]), { mode: "summary" });
  api.mockResolvedValueOnce({
    ...data, ...revised, board: edited.request.board, rack: [..."TRAINER"], playableWords: { CSW2024: ["TRAINS"] },
  });
  expect((await session.check()).status).toBe("success");
  expect(api).toHaveBeenCalledTimes(2);
});

for (const mode of ["manual", "game"]) {
  it.each(["hint", "check", "analyze"])("shares one search in " + mode + " with %s first", async first => {
    const draft = Object.fromEntries(data.groups[0].bestMove.tiles.map(({ row, col, letter }) => [
      `${row},${col}`, markRackDraft({ letter, points: 1 }),
    ]));
    const tiles = rack.map(letter => ({ letter }));
    const attempt = mode === "manual" ? manualHintPosition(draft, "") : gameHintPosition("g:1", {}, [], draft);
    const original = mode === "manual" ? manualHintPosition({}, "STAC") : gameHintPosition("g:1", {}, tiles, {});
    const session = new HintSession();
    session.update(attempt);
    const reveal = () => loadInitialAnalysis(original.request);
    if (first === "analyze") expect(await reveal()).toBe(data);
    if (first === "hint") expect((await session.hint()).unlocked).toBe(1);
    expect((await session.check()).status).toBe("success");
    expect(session.unlockedCount).toBe(first === "hint" ? 1 : 0);
    session.update(original);
    expect((await session.hint()).unlocked).toBe(1);
    expect(await reveal()).toBe(data);
    session.update(attempt);
    expect((await session.check()).status).toBe("success");
    expect(session.unlockedCount).toBe(1);
    expect(api).toHaveBeenCalledOnce();
    if (mode === "game") {
      session.update({ ...original, turn: "g:2" });
      expect(session.unlockedCount).toBe(0);
    }
  });
}

it("keeps progress private until the identical dictionary override is approved again", async () => {
  const records = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: records.get.bind(records), setItem: records.set.bind(records), removeItem: records.delete.bind(records),
  });
  try {
    const accepted = { ...position, request: initialAnalysis([], rack, true) };
    const first = new HintSession("live");
    first.update(accepted);
    await first.hint();
    const reload = new HintSession("live");
    reload.update(position);
    expect(reload.unlockedCount).toBe(0);
    reload.update(accepted);
    expect(reload.unlockedCount).toBe(1);
    reload.update({ ...position, turn: "next" });
    reload.update(accepted);
    expect(reload.unlockedCount).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
