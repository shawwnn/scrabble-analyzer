import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  initialWorkspacePath,
  isWorkspaceFrame,
  isWorkspacePagePath,
  readWorkspacePosition,
  requestWorkspacePage,
  saveWorkspacePosition,
  setWorkspaceEnabled,
  WORKSPACE_ENABLED_KEY,
  WORKSPACE_PICKER_PATH,
  WORKSPACE_POSITION_KEY,
  writeWorkspaceEnabled,
} from "./floating-workspace";

describe("floating workspace preferences", () => {
  let storage: Map<string, string>;
  let browser: EventTarget & {
    parent: { postMessage: ReturnType<typeof vi.fn> } | unknown;
    location: { origin: string; search: string };
  };

  beforeEach(() => {
    storage = new Map();
    browser = Object.assign(new EventTarget(), {
      parent: null as unknown,
      location: { origin: "https://scrabble.test", search: "" },
    });
    browser.parent = browser;
    vi.stubGlobal("window", browser);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("notifies subscribers when the preference changes", () => {
    const listener = vi.fn();
    browser.addEventListener("floating-workspace-preference", listener);
    writeWorkspaceEnabled(true);
    expect(storage.get(WORKSPACE_ENABLED_KEY)).toBe("true");
    expect(listener).toHaveBeenCalledOnce();
  });

  it("keeps the preference when disabling is cancelled", () => {
    storage.set(WORKSPACE_ENABLED_KEY, "true");
    browser.addEventListener("floating-workspace-before-change", (event) =>
      event.preventDefault(),
    );
    setWorkspaceEnabled(false);
    expect(storage.get(WORKSPACE_ENABLED_KEY)).toBe("true");
  });

  it("validates saved positions and restores valid ones", () => {
    expect(readWorkspacePosition()).toEqual({ side: "right", y: 0.65 });
    for (const value of [
      "invalid",
      '{"side":"left","y":2}',
      '{"side":"top","y":0.5}',
    ]) {
      storage.set(WORKSPACE_POSITION_KEY, value);
      expect(readWorkspacePosition()).toEqual({ side: "right", y: 0.65 });
    }
    saveWorkspacePosition({ side: "left", y: 0.25 });
    expect(readWorkspacePosition()).toEqual({ side: "left", y: 0.25 });
  });

  it("accepts only known initial pages", () => {
    browser.location.search = "?workspace-page=%2Fanalyzer%2Fmanual";
    expect(initialWorkspacePath()).toBe("/analyzer/manual");
    browser.location.search = "?workspace-page=https%3A%2F%2Fexample.com";
    expect(initialWorkspacePath()).toBe(WORKSPACE_PICKER_PATH);
    expect(isWorkspacePagePath("/games/unknown")).toBe(false);
  });

  it("asks the parent to handle settings and navigation from a frame", () => {
    const postMessage = vi.fn();
    browser.parent = { postMessage };
    browser.location.search = "?floating-workspace=1";
    expect(isWorkspaceFrame()).toBe(true);
    setWorkspaceEnabled(false);
    requestWorkspacePage("/analyzer/manual");
    requestWorkspacePage("https://example.com");
    expect(postMessage).toHaveBeenCalledTimes(2);
    expect(postMessage).toHaveBeenCalledWith(
      { type: "scrabble-workspace-set-enabled", enabled: false },
      "https://scrabble.test",
    );
    expect(postMessage).toHaveBeenCalledWith(
      { type: "scrabble-workspace-open-page", path: "/analyzer/manual" },
      "https://scrabble.test",
    );
    expect(storage.has(WORKSPACE_ENABLED_KEY)).toBe(false);
  });

  it("does not treat a top-level URL as a workspace frame", () => {
    browser.location.search = "?floating-workspace=1";
    expect(isWorkspaceFrame()).toBe(false);
  });
});
