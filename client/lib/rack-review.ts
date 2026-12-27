export function replaceReviewedRackLetter(rack: string, location: string, letter: string): string | null {
  const match = /^rack-([1-7])$/.exec(location);
  if (!match || !/^[A-Z]$/.test(letter) || !/^[A-Z?]{1,7}$/.test(rack)) return null;
  const index = Number(match[1]) - 1;
  if (index >= rack.length) return null;
  const tiles = [...rack];
  tiles[index] = letter;
  return tiles.join("");
}
