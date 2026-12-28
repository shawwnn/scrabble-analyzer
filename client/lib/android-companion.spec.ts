import { describe, expect, it, vi, afterEach } from "vitest";
import {
  ANDROID_COMPANION_AGENT,
  isAndroidCompanion,
  takeAndroidAuthCallback,
} from "./android-companion";

afterEach(() => vi.unstubAllGlobals());

describe("Android companion", () => {
  it("detects only the native companion user agent", () => {
    expect(isAndroidCompanion("Mozilla/5.0 Android Chrome")).toBe(false);
    expect(
      isAndroidCompanion(`Mozilla/5.0 Android ${ANDROID_COMPANION_AGENT}`),
    ).toBe(true);
  });

  it("consumes a native callback once", () => {
    vi.stubGlobal("navigator", { userAgent: ANDROID_COMPANION_AGENT });
    const browser = { __scrabbleAndroidAuth: { code: "test-code" } };
    vi.stubGlobal("window", browser);
    expect(takeAndroidAuthCallback()).toEqual({ code: "test-code" });
    expect(takeAndroidAuthCallback()).toBeNull();
  });
});
