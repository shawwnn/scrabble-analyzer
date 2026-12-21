import { expect, it, vi } from "vitest";
import { hintPress } from "./hint-press";

it.each([
  [100, false, 1, 0], [350, false, 0, 0], [1000, false, 0, 0],
  [1999, false, 0, 0], [2000, false, 0, 1], [50, true, 0, 0],
] as const)("handles release at %d ms (cancel %s)", (ms, cancel, taps, checks) => {
  vi.useFakeTimers();
  try {
    const tap = vi.fn(), check = vi.fn();
    const holding = vi.fn();
    const press = hintPress(tap, check, holding);
    vi.advanceTimersByTime(3000);
    press.begin();
    vi.advanceTimersByTime(ms);
    expect(holding).toHaveBeenLastCalledWith(ms < 2000);
    if (cancel) press.cancel();
    press.release();
    vi.runAllTimers();
    expect(holding.mock.calls).toEqual([[true], [false]]);
    expect(tap).toHaveBeenCalledTimes(taps);
    expect(check).toHaveBeenCalledTimes(checks);
  } finally {
    vi.useRealTimers();
  }
});
