export const ANDROID_COMPANION_AGENT = "ScrabbleAnalyzerAndroid/1";
export const ANDROID_AUTH_CALLBACK = "scrabble-analyzer://auth/callback";

export type AndroidAuthCallback = { code?: string; error?: string };

declare global {
  interface Window {
    __scrabbleAndroidAuth?: AndroidAuthCallback;
  }
}

export function isAndroidCompanion(
  agent = typeof navigator === "undefined" ? "" : navigator.userAgent,
): boolean {
  return agent.includes(ANDROID_COMPANION_AGENT);
}

export function takeAndroidAuthCallback(): AndroidAuthCallback | null {
  if (!isAndroidCompanion() || !window.__scrabbleAndroidAuth) return null;
  const callback = window.__scrabbleAndroidAuth;
  delete window.__scrabbleAndroidAuth;
  return callback;
}
