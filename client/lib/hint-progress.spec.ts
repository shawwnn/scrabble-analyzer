import { afterEach, expect, it, vi } from "vitest";
import { restoreHintProgress, saveHintProgress } from "./hint-progress";

afterEach(() => vi.unstubAllGlobals());

it("isolates scopes and drops obsolete or invalid counts", () => {
  const store = new Map();
  vi.stubGlobal("sessionStorage", { getItem: store.get.bind(store), setItem: store.set.bind(store),
    removeItem: store.delete.bind(store) });
  saveHintProgress("manual", "one", 2);
  expect(restoreHintProgress("game", "one")).toBe(0);
  expect(restoreHintProgress("manual", "one")).toBe(2);
  expect(restoreHintProgress("manual", "two")).toBe(0);
  expect(restoreHintProgress("manual", "one")).toBe(0);
  saveHintProgress("manual", "one", 5);
  expect(restoreHintProgress("manual", "one")).toBe(0);
});

it("ignores unavailable or corrupt storage", () => {
  saveHintProgress("manual", "one", 1);
  vi.stubGlobal("sessionStorage", { getItem: () => "{" });
  expect(restoreHintProgress("manual", "one")).toBe(0);
});
