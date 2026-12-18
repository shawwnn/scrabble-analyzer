import type { Move } from "./api";

/** The literal sequence must be supplied by nonblank tiles in the rack. */
export function rackHasExactSequence(rack: readonly string[], sequence: string): boolean {
  const counts = new Map<string, number>();
  for (const tile of rack) {
    const letter = tile.toUpperCase();
    if (letter !== "?") counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  for (const letter of sequence.toUpperCase()) {
    const available = counts.get(letter) ?? 0;
    if (available === 0) return false;
    counts.set(letter, available - 1);
  }
  return true;
}

/** Matches one legal placement, including the source of each sequence tile. */
export function moveMatchesExactSequence(
  move: Move,
  sequence: string,
  extraBoardLetters: number,
): boolean {
  const literal = sequence.trim().toUpperCase();
  if (!/^[A-Z]+$/.test(literal) || !Number.isInteger(extraBoardLetters) || extraBoardLetters < 0) return false;
  if (move.wordLength > move.rackTilesUsed + move.leftoverRack.length + extraBoardLetters) return false;
  if (move.wordLength - move.rackTilesUsed > extraBoardLetters) return false;

  const stepRow = move.direction === "vertical" ? 1 : 0;
  const stepCol = move.direction === "horizontal" ? 1 : 0;
  const placed = new Map(move.tiles.map((tile) => [`${tile.row},${tile.col}`, tile]));
  const word = move.word.toUpperCase();
  let start = word.indexOf(literal);
  while (start !== -1) {
    let suppliedByRack = true;
    for (let offset = 0; offset < literal.length; offset += 1) {
      const index = start + offset;
      const tile = placed.get(`${move.row + stepRow * index},${move.col + stepCol * index}`);
      if (!tile || tile.blank || tile.letter.toUpperCase() !== literal[offset]) {
        suppliedByRack = false;
        break;
      }
    }
    if (suppliedByRack) return true;
    start = word.indexOf(literal, start + 1);
  }
  return false;
}
