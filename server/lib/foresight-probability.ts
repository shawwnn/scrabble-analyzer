function choose(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  const reduced = Math.min(k, n - k);
  let result = 1n;
  for (let index = 1; index <= reduced; index += 1)
    result = (result * BigInt(n - reduced + index)) / BigInt(index);
  return result;
}

/** Probability that a random refill contains at least the required tile multiset. */
export function favorableDrawProbability(
  bag: ReadonlyArray<string>,
  requiredTiles: ReadonlyArray<string>,
  drawCount: number,
): number | null {
  if (drawCount < requiredTiles.length || drawCount > bag.length) return null;

  const available = count(bag);
  const required = count(requiredTiles);
  for (const [letter, amount] of required) {
    if ((available.get(letter) ?? 0) < amount) return null;
  }

  let ways = Array<bigint>(drawCount + 1).fill(0n);
  ways[0] = 1n;
  for (const [letter, amount] of available) {
    const minimum = required.get(letter) ?? 0;
    const next = Array<bigint>(drawCount + 1).fill(0n);
    for (let selected = 0; selected <= drawCount; selected += 1) {
      if (ways[selected] === 0n) continue;
      for (
        let copies = minimum;
        copies <= Math.min(amount, drawCount - selected);
        copies += 1
      ) {
        next[selected + copies] += ways[selected] * choose(amount, copies);
      }
    }
    ways = next;
  }

  return Number(ways[drawCount]) / Number(choose(bag.length, drawCount));
}

/** Probability that a refill supplies every required letter, using blanks as wildcards. */
export function favorableDrawProbabilityWithBlanks(
  bag: ReadonlyArray<string>,
  requiredLetters: ReadonlyArray<string>,
  drawCount: number,
): number | null {
  if (drawCount < 0 || drawCount > bag.length) return null;

  const available = count(bag);
  const required = count(requiredLetters);
  const blankCount = available.get("?") ?? 0;
  const letterEntries = [...required.entries()];
  const relevantLetterCount = letterEntries.reduce(
    (total, [letter]) => total + (available.get(letter) ?? 0),
    0,
  );
  const fillerCount = bag.length - blankCount - relevantLetterCount;
  let favorableWays = 0n;

  function visit(
    index: number,
    selectedLetters: number,
    deficits: number,
    combinations: bigint,
  ): void {
    if (index === letterEntries.length) {
      const firstBlankCount = deficits;
      const lastBlankCount = Math.min(blankCount, drawCount - selectedLetters);
      for (
        let blanks = firstBlankCount;
        blanks <= lastBlankCount;
        blanks += 1
      ) {
        const fillers = drawCount - selectedLetters - blanks;
        if (fillers < 0 || fillers > fillerCount) continue;
        favorableWays +=
          combinations *
          choose(blankCount, blanks) *
          choose(fillerCount, fillers);
      }
      return;
    }

    const [letter, amountNeeded] = letterEntries[index];
    const amountAvailable = available.get(letter) ?? 0;
    for (
      let selected = 0;
      selected <= Math.min(amountAvailable, drawCount - selectedLetters);
      selected += 1
    ) {
      visit(
        index + 1,
        selectedLetters + selected,
        deficits + Math.max(0, amountNeeded - selected),
        combinations * choose(amountAvailable, selected),
      );
    }
  }

  visit(0, 0, 0, 1n);
  return Number(favorableWays) / Number(choose(bag.length, drawCount));
}

export function exactDrawProbability(
  bag: ReadonlyArray<string>,
  draw: ReadonlyArray<string>,
): number | null {
  if (draw.length === 0) return 1;
  const available = count(bag);
  const required = count(draw);
  if (draw.length > bag.length) return null;
  for (const [letter, amount] of required)
    if ((available.get(letter) ?? 0) < amount) return null;

  let numerator = 1n;
  for (const [letter, amount] of required)
    numerator *= choose(available.get(letter) ?? 0, amount);
  const denominator = choose(bag.length, draw.length);
  return Number(numerator) / Number(denominator);
}

function count(tiles: ReadonlyArray<string>): Map<string, number> {
  return tiles.reduce((result, tile) => {
    const letter = tile.toUpperCase();
    result.set(letter, (result.get(letter) ?? 0) + 1);
    return result;
  }, new Map<string, number>());
}
