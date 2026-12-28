import type { WorkspacePosition } from "./floating-workspace";

export const BUBBLE_SIZE = 56;
export const DOCK_MARGIN = 12;
const GAP = 8;

export type DockRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};
export type DockViewport = { width: number; height: number };

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, Math.max(min, max)));

export function dockTop(position: WorkspacePosition, height: number): number {
  return clamp(
    position.y * Math.max(0, height - BUBBLE_SIZE),
    DOCK_MARGIN,
    height - BUBBLE_SIZE - DOCK_MARGIN,
  );
}

function overlapArea(a: DockRect, b: DockRect): number {
  return (
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  );
}

// Prefer the requested edge and height. Move to the nearest clear space when
// the board, rack or action bar would otherwise sit underneath the bubble.
export function resolveWorkspaceDock(
  preferred: WorkspacePosition,
  viewport: DockViewport,
  protectedRects: readonly DockRect[],
): WorkspacePosition {
  const desiredTop = dockTop(preferred, viewport.height);
  const maxTop = viewport.height - BUBBLE_SIZE - DOCK_MARGIN;
  const tops = [desiredTop, DOCK_MARGIN, maxTop];
  for (const rect of protectedRects) {
    tops.push(rect.top - BUBBLE_SIZE - GAP, rect.bottom + GAP);
  }
  let best = { side: preferred.side, top: desiredTop, score: Infinity };
  for (const side of [
    preferred.side,
    preferred.side === "left" ? "right" : "left",
  ] as const) {
    const left =
      side === "left"
        ? DOCK_MARGIN
        : viewport.width - BUBBLE_SIZE - DOCK_MARGIN;
    for (const candidate of tops) {
      const top = clamp(candidate, DOCK_MARGIN, maxTop);
      const bubble = {
        left: left - GAP,
        top: top - GAP,
        right: left + BUBBLE_SIZE + GAP,
        bottom: top + BUBBLE_SIZE + GAP,
      };
      const overlap = protectedRects.reduce(
        (sum, rect) => sum + overlapArea(bubble, rect),
        0,
      );
      const score =
        overlap * 1000 +
        Math.abs(top - desiredTop) +
        (side === preferred.side ? 0 : 80);
      if (score < best.score) best = { side, top, score };
    }
  }
  return {
    side: best.side,
    y: best.top / Math.max(1, viewport.height - BUBBLE_SIZE),
  };
}

export function visibleDockRects(
  root: HTMLElement | null,
  viewport: DockViewport,
): DockRect[] {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      ".board-shell, .rack-tile-row, [data-workspace-dock-protected]",
    ),
  ).flatMap((element) => {
    if (!element.getClientRects().length) return [];
    const rect = element.getBoundingClientRect();
    const clipped = {
      left: Math.max(0, rect.left),
      top: Math.max(0, rect.top),
      right: Math.min(viewport.width, rect.right),
      bottom: Math.min(viewport.height, rect.bottom),
    };
    return clipped.right > clipped.left && clipped.bottom > clipped.top
      ? [clipped]
      : [];
  });
}
