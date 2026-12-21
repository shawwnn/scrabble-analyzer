import { describe, expect, it, vi } from "vitest";
import * as store from "./guest-practice-store";

const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => values.set(key, value),
  removeItem: (key: string) => values.delete(key),
};

describe("guest practice store", () => it("persists, touches, expires, and clears", () => {
  store.clearGuestPracticeSession(storage);
  const started = store.startGuestPracticeSession(100, storage);
  expect(store.loadGuestPracticeSession(100, storage)).toEqual(started);
  expect(store.touchGuestPracticeSession(200, storage)?.lastActivityAt).toBe(200);
  expect(store.loadGuestPracticeSession(200 + store.GUEST_IDLE_MS, storage)).toBeNull();
  expect(values.size).toBe(0);
}));

it("notifies a tab when another tab changes the session", () => {
  let handler: ((event: StorageEvent) => void) | undefined;
  vi.stubGlobal("window", {
    localStorage: storage,
    addEventListener: (_: string, fn: typeof handler) => { handler = fn; },
    removeEventListener: vi.fn(),
  });
  store.startGuestPracticeSession(300, storage);
  const listener = vi.fn();
  const stop = store.subscribeGuestPracticeSession(listener);
  const recent = Date.now();
  storage.setItem(store.GUEST_PRACTICE_KEY, JSON.stringify({ id: "other", lastActivityAt: recent }));
  handler?.({ key: store.GUEST_PRACTICE_KEY } as StorageEvent);
  expect(listener).toHaveBeenCalledWith({ id: "other", lastActivityAt: recent });
  stop();
  vi.unstubAllGlobals();
});

it("clears malformed session storage", () => {
  storage.setItem(store.GUEST_PRACTICE_KEY, "not-json");
  expect(store.loadGuestPracticeSession(Date.now(), storage)).toBeNull();
  expect(values.size).toBe(0);
});

it("shares a new guest ID between the first board, shell and reload until expiry", () => {
  store.clearGuestPracticeSession(storage);
  const first = store.ensureGuestPracticeSession(100, storage);
  expect(store.ensureGuestPracticeSession(101, storage).id).toBe(first.id);
  expect(store.loadGuestPracticeSession(102, storage)?.id).toBe(first.id);
  expect(store.ensureGuestPracticeSession(100 + store.GUEST_IDLE_MS, storage).id).not.toBe(first.id);
  store.clearGuestPracticeSession(storage);
});
