import { describe, expect, it } from "vitest";
import {
  BUBBLE_SIZE,
  DOCK_MARGIN,
  dockTop,
  resolveWorkspaceDock,
} from "./workspace-docking";

const viewport = { width: 390, height: 844 };

describe("workspace bubble docking", () => {
  it("keeps the requested edge and height when clear", () => {
    const position = { side: "right" as const, y: 0.5 };
    expect(resolveWorkspaceDock(position, viewport, [])).toEqual(position);
  });

  it("moves above or below a full-width board and rack", () => {
    const position = resolveWorkspaceDock({ side: "right", y: 0.5 }, viewport, [
      { left: 0, right: 390, top: 180, bottom: 570 },
      { left: 0, right: 390, top: 580, bottom: 640 },
    ]);
    const top = dockTop(position, viewport.height);
    expect(top).toBeGreaterThanOrEqual(648);
    expect(top + BUBBLE_SIZE).toBeLessThanOrEqual(
      viewport.height - DOCK_MARGIN,
    );
  });

  it("uses the opposite edge when the preferred edge is obstructed", () => {
    const position = resolveWorkspaceDock({ side: "right", y: 0.5 }, viewport, [
      { left: 300, right: 390, top: 0, bottom: 844 },
    ]);
    expect(position.side).toBe("left");
    expect(position.y).toBe(0.5);
  });

  it("stays within the viewport when every edge is obstructed", () => {
    const position = resolveWorkspaceDock({ side: "left", y: 1 }, viewport, [
      { left: 0, right: 390, top: 0, bottom: 844 },
    ]);
    const top = dockTop(position, viewport.height);
    expect(top).toBeGreaterThanOrEqual(DOCK_MARGIN);
    expect(top + BUBBLE_SIZE).toBeLessThanOrEqual(
      viewport.height - DOCK_MARGIN,
    );
  });
});
