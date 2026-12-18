export type SuggestionTab = "letters" | "sequence";

export type SuggestionTabViews<T> = Partial<Record<SuggestionTab, T>>;

export function switchSuggestionTab<T>(
  views: SuggestionTabViews<T>,
  from: SuggestionTab,
  to: SuggestionTab,
  current: T,
): { views: SuggestionTabViews<T>; restored: T | undefined } {
  const next = { ...views, [from]: current };
  return { views: next, restored: next[to] };
}

export function showSuggestionMoves(
  tab: SuggestionTab,
  filter: { sequence?: string } | null,
): boolean {
  return tab === "sequence" ? Boolean(filter?.sequence) : !filter?.sequence;
}
