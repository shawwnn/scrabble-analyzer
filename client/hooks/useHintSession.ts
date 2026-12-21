import { boardDictionaryIssues } from "@/lib/analyze-api";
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
  const [prompt, setPrompt] = useState<{ issues: string[]; check: boolean } | null>(null);
  const retry = useRef<{ key: string; check: boolean }>();
  const pending = useRef<symbol>();

  useLayoutEffect(() => {
    setBusy(false);
    setPrompt(null);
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
    } catch (reason) {
      if (pending.current !== token) return;
      const issues = boardDictionaryIssues(reason);
      if (issues.length && !position?.request.allowInvalidBoardWords) setPrompt({ issues, check });
      else publish(warning("Unable to verify this move."));
    } finally {
      if (pending.current === token) {
        pending.current = undefined;
        setBusy(false);
      }
    }
  }, [session, publish, key]);

  useLayoutEffect(() => {
    const next = retry.current;
    retry.current = undefined;
    if (next?.key === key) void run(next.check);
  }, [key, run]);

  function approve(setOverride: (value: string) => void) {
    if (!prompt || !position) return;
    const request = { ...position.request, allowInvalidBoardWords: true };
    retry.current = { key: analysisPositionKey(position.turn, request), check: prompt.check };
    setOverride(key);
  }

  function reset() {
    session.reset();
    pending.current = undefined;
    setBusy(false);
    feedback.dismiss();
  }
  return { ...feedback, busy, run, reset, prompt, approve, cancel: () => setPrompt(null) };
}
