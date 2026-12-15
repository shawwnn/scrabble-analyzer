export function referenceId(title: string, rack: string[] = []): string {
  const text = title.trim() || rack.join("") || "position";
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "position";
}

export function nextReferenceId(base: string, used: Iterable<string>): string {
  const names = new Set(used);
  if (!names.has(base)) return base;
  let number = 2;
  while (names.has(`${base}-${number}`)) number++;
  return `${base}-${number}`;
}

export function nextGameId(used: Iterable<string>): string {
  const numbers = [...used].map((id) => /^full-game-(\d{3})$/.exec(id)?.[1]).filter(Boolean).map(Number);
  return `full-game-${String(Math.max(0, ...numbers) + 1).padStart(3, "0")}`;
}

export type ReferenceOrigin = "git" | "site";

export function canSeedReference(existing: { origin?: ReferenceOrigin } | null): boolean {
  return existing?.origin !== "site";
}
