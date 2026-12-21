export const GUEST_PRACTICE_KEY = "scrabble-analyzer:guest-practice:v1";
export const GUEST_GAMES_KEY = "scrabble-analyzer:guest-games:v1";
export const GUEST_IDLE_MS = 30 * 60 * 1000;
export type GuestPracticeSession = { id: string; lastActivityAt: number };
type GuestStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
let memory: GuestPracticeSession | null = null;
const browserStorage = (): GuestStorage | null => typeof window === "undefined" ? null : window.localStorage;
function write(session: GuestPracticeSession, storage: GuestStorage | null) {
  memory = session;
  storage?.setItem(GUEST_PRACTICE_KEY, JSON.stringify(session));
}
export function loadGuestPracticeSession(now = Date.now(), storage = browserStorage()) {
  const raw = storage?.getItem(GUEST_PRACTICE_KEY);
  let session: GuestPracticeSession | null;
  try {
    session = raw ? (JSON.parse(raw) as GuestPracticeSession) : storage ? null : memory;
  } catch {
    clearGuestPracticeSession(storage);
    return null;
  }
  if (!session) return null;
  if (now - session.lastActivityAt >= GUEST_IDLE_MS) { clearGuestPracticeSession(storage); return null; }
  memory = session; return session;
}
export function startGuestPracticeSession(now = Date.now(), storage = browserStorage()) {
  const id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  const session = { id, lastActivityAt: now };
  write(session, storage);
  return session;
}
export function ensureGuestPracticeSession(now = Date.now(), storage = browserStorage()) {
  return loadGuestPracticeSession(now, storage) ?? startGuestPracticeSession(now, storage);
}

export function touchGuestPracticeSession(now = Date.now(), storage = browserStorage()) {
  const session = loadGuestPracticeSession(now, storage);
  if (!session) return null;
  const next = { ...session, lastActivityAt: now };
  write(next, storage);
  return next;
}
export function clearGuestPracticeSession(storage = browserStorage()) {
  memory = null;
  storage?.removeItem(GUEST_PRACTICE_KEY);
  storage?.removeItem(GUEST_GAMES_KEY);
}

export function subscribeGuestPracticeSession(listener: (session: GuestPracticeSession | null) => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === GUEST_PRACTICE_KEY) listener(loadGuestPracticeSession());
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
