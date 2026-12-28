import { useSyncExternalStore } from "react";
import { isAndroidCompanion } from "./android-companion";

export const WORKSPACE_DEVICE_QUERY =
  "(pointer: coarse) and (max-width: 1366px)";
export const WORKSPACE_ENABLED_KEY = "scrabble-floating-workspace";
export const WORKSPACE_POSITION_KEY = "scrabble-floating-workspace-position";
export const WORKSPACE_FRAME_PARAM = "floating-workspace";

export function isWorkspaceFrame(): boolean {
  return (
    typeof window !== "undefined" &&
    window.parent !== window &&
    new URLSearchParams(window.location.search).get(WORKSPACE_FRAME_PARAM) ===
      "1"
  );
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(WORKSPACE_ENABLED_KEY) === "true";
  } catch {
    return false;
  }
}

function subscribeEnabled(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("floating-workspace-preference", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("floating-workspace-preference", listener);
  };
}

export function writeWorkspaceEnabled(enabled: boolean) {
  try {
    localStorage.setItem(WORKSPACE_ENABLED_KEY, String(enabled));
  } catch {
    /* Storage is optional. */
  }
  window.dispatchEvent(new Event("floating-workspace-preference"));
}

export function setWorkspaceEnabled(enabled: boolean) {
  if (isWorkspaceFrame()) {
    window.parent.postMessage(
      { type: "scrabble-workspace-set-enabled", enabled },
      window.location.origin,
    );
    return;
  }
  const request = new CustomEvent("floating-workspace-before-change", {
    cancelable: true,
    detail: { enabled },
  });
  if (window.dispatchEvent(request)) writeWorkspaceEnabled(enabled);
}

export function useWorkspaceEnabled() {
  return useSyncExternalStore(subscribeEnabled, readEnabled, () => false);
}

function subscribeDevice(listener: () => void) {
  const media = window.matchMedia(WORKSPACE_DEVICE_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function isAppleMobileDevice(
  agent: string,
  platform: string,
  touchPoints: number,
): boolean {
  return (
    /iPhone|iPad|iPod/i.test(agent) ||
    ((platform === "MacIntel" || /Macintosh/i.test(agent)) && touchPoints > 1)
  );
}

export function isWorkspaceDevice(): boolean {
  return (
    !isAndroidCompanion() &&
    !isAppleMobileDevice(
      navigator.userAgent,
      navigator.platform,
      navigator.maxTouchPoints ?? 0,
    ) &&
    window.matchMedia(WORKSPACE_DEVICE_QUERY).matches
  );
}

export function useWorkspaceDevice() {
  return useSyncExternalStore(subscribeDevice, isWorkspaceDevice, () => false);
}

export type WorkspacePosition = { side: "left" | "right"; y: number };

export function readWorkspacePosition(): WorkspacePosition {
  try {
    const value = JSON.parse(
      localStorage.getItem(WORKSPACE_POSITION_KEY) ?? "null",
    );
    if (
      (value?.side === "left" || value?.side === "right") &&
      Number.isFinite(value.y) &&
      value.y >= 0 &&
      value.y <= 1
    )
      return value;
  } catch {
    /* Use the default position. */
  }
  return { side: "right", y: 0.65 };
}

export function saveWorkspacePosition(position: WorkspacePosition) {
  try {
    localStorage.setItem(WORKSPACE_POSITION_KEY, JSON.stringify(position));
  } catch {
    /* Storage is optional. */
  }
}

export const WORKSPACE_PICKER_PATH = "/workspace-picker";
export const WORKSPACE_PAGE_PARAM = "workspace-page";
export const WORKSPACE_PAGE_PATHS = [
  "/analyzer/upload",
  "/analyzer/manual",
  "/games",
  "/games/new",
  "/history",
  "/analyzer/references/single-turn",
  "/analyzer/references/multi-turn",
  "/settings",
] as const;

export function isWorkspacePagePath(path: unknown): path is string {
  return (
    typeof path === "string" &&
    (WORKSPACE_PAGE_PATHS as readonly string[]).includes(path)
  );
}

export function initialWorkspacePath(): string {
  const path = new URLSearchParams(window.location.search).get(
    WORKSPACE_PAGE_PARAM,
  );
  return isWorkspacePagePath(path) ? path : WORKSPACE_PICKER_PATH;
}

export function requestWorkspacePage(path: string) {
  if (!isWorkspacePagePath(path) && path !== WORKSPACE_PICKER_PATH) return;
  window.parent.postMessage(
    { type: "scrabble-workspace-open-page", path },
    window.location.origin,
  );
}
