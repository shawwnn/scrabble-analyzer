import { useAuth } from "@/auth/AuthProvider";
import { ensureGuestPracticeSession } from "@/lib/guest-practice-store";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HintSession, type HintPosition } from "@/lib/hint-session";
import { analysisPositionKey } from "@/lib/shared-analysis-cache";
import { checkNotice, clueNotice, warning } from "@/lib/hint-notice";
import { useHintFeedback } from "./useHintFeedback";

export function useHintSession(scope: string, position: HintPosition | null) {
  const { user } = useAuth();
  const [guestId, setGuestId] = useState<string>();
  useLayoutEffect(() => {
    if (user) return;
    try {
      setGuestId(ensureGuestPracticeSession().id);
    } catch {
      setGuestId(undefined);
    }
  }, [user]);
  const owner = user?.id ?? guestId;
  const session = useMemo(() => new HintSession(owner && owner + ":" + scope), [owner, scope]);
  const key = position ? analysisPositionKey(position.turn, position.request) : "";
  const { publish, ...feedback } = useHintFeedback(JSON.stringify([owner, scope, key]));
  const [busy, setBusy] = useState(false);
  const pending = useRef<symbol>();

  useLayoutEffect(() => {
    setBusy(false);
    return () => {
      pending.current = undefined;
      session.update(null);
    };
  }, [session, key]);
  useLayoutEffect(() => session.update(position));

  const run = useCallback(async (check: boolean) => {
    if (pending.current) return;
    const token = pending.current = Symbol();
    setBusy(true);
    try {
      if (check) {
        const result = await session.check();
        if (result && pending.current === token) publish(checkNotice(result));
      } else {
        const count = session.unlockedCount;
        const result = await session.hint();
        if (result && pending.current === token) publish(clueNotice(result, count));
      }
    } catch {
      if (pending.current === token) publish(warning("Unable to verify this move."));
    } finally {
      if (pending.current === token) {
        pending.current = undefined;
        setBusy(false);
      }
    }
  }, [session, publish, key]);

  function reset() {
    session.reset();
    pending.current = undefined;
    setBusy(false);
    feedback.dismiss();
  }
  return { ...feedback, busy, run, reset };
}
