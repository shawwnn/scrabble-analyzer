export type FutureDrawConstraints = {
  leave: ReadonlyArray<string>;
  bag: ReadonlyArray<string>;
  drawCount: number;
};

export type PreparedFutureDrawConstraints = FutureDrawConstraints & {
  leaveCounts: Map<string, number>;
  bagCounts: Map<string, number>;
  leaveBlankCount: number;
  bagBlankCount: number;
};

function countTiles(tiles: ReadonlyArray<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const tile of tiles) {
    const letter = tile.toUpperCase();
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  return counts;
}

export function prepareFutureDrawConstraints(
  constraints: FutureDrawConstraints,
): PreparedFutureDrawConstraints {
  const leaveCounts = countTiles(constraints.leave);
  const bagCounts = countTiles(constraints.bag);
  return {
    ...constraints,
    leaveCounts,
    bagCounts,
    leaveBlankCount: leaveCounts.get("?") ?? 0,
    bagBlankCount: bagCounts.get("?") ?? 0,
  };
}

export function canSupplyFutureDraw(
  placed: ReadonlyArray<{ letter: string }>,
  nextLetter: string,
  constraints: PreparedFutureDrawConstraints,
): boolean {
  const used = countTiles([...placed.map(({ letter }) => letter), nextLetter]);
  let totalNeeded = 0;
  let bagLettersAvailable = 0;
  for (const [letter, count] of used) {
    const needed = Math.max(0, count - (constraints.leaveCounts.get(letter) ?? 0));
    totalNeeded += needed;
    bagLettersAvailable += Math.min(needed, constraints.bagCounts.get(letter) ?? 0);
  }
  const drawNeeded = Math.max(0, totalNeeded - constraints.leaveBlankCount);
  return drawNeeded <= constraints.drawCount &&
    drawNeeded <= bagLettersAvailable + constraints.bagBlankCount;
}

