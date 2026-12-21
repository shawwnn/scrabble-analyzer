import { useSyncExternalStore } from "react";

// Touch tablets share viewport widths with desktop windows.
export const TABLET_MEDIA_QUERY =
  "(min-width: 768px) and (max-width: 1279px) and (pointer: coarse)";

function subscribeToTabletMedia(onChange: () => void) {
  const media = window.matchMedia(TABLET_MEDIA_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getTabletSnapshot() {
  return typeof window !== "undefined" && window.matchMedia(TABLET_MEDIA_QUERY).matches;
}

export function useIsTablet() {
  return useSyncExternalStore(subscribeToTabletMedia, getTabletSnapshot, () => false);
}
