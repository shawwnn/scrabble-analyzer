import { useCallback, useLayoutEffect, useState } from "react";

export type HintNotice = {
  tone: "hint" | "warning" | "success";
  text: string;
  recap?: string[];
};

export function useHintFeedback(position: string) {
  const [notice, show] = useState<HintNotice | null>(null);
  const [sequence, setSequence] = useState(0);
  const publish = useCallback((message: HintNotice) => {
    setSequence(value => value + 1);
    show(message);
  }, []);
  const dismiss = useCallback(() => show(null), []);

  useLayoutEffect(dismiss, [position, dismiss]);
  useLayoutEffect(() => {
    if (!notice || notice.recap) return;
    const timer = window.setTimeout(dismiss, 5000);
    return () => window.clearTimeout(timer);
  }, [notice, sequence, dismiss]);

  return { notice, publish, dismiss, sequence };
}
