import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { projectForesightBoard } from "../../lib/foresight-board";

const files = [
  "foresight-um-i8-board.json",
  "foresight-qi-k7-board.json",
  "foresight-gor-j8-board.json",
  "foresight-ava-i2-board.json",
  "foresight-rzo-h6-board.json",
  "foresight-hierodule-f8-board.json",
];

function coordinate(value: string) {
  return {
    row: Number(value.slice(1)) - 1,
    col: value.charCodeAt(0) - 65,
  };
}

describe("offensive Foresight fixture replay", () => {
  it.each(files)("projects the submitted move in %s", (file) => {
    const fixture = JSON.parse(
      readFileSync(new URL(`./${file}`, import.meta.url), "utf8"),
    );
    const board = Object.entries(fixture.occupied_tiles).map(([coord, letter]) => ({
      ...coordinate(coord),
      letter: String(letter),
    }));
    const move = fixture.foresight.submitted_play;
    const tiles = move.tiles
      .filter((tile: { placed?: boolean }) => tile.placed !== false)
      .map((tile: { coord: string; letter: string }) => ({
        ...coordinate(tile.coord),
        letter: tile.letter,
      }));
    const projected = projectForesightBoard(board, { tiles } as any);
    const remaining = [...fixture.foresight.rack_before];
    for (const tile of tiles) {
      const index = remaining.indexOf(tile.letter);
      if (index >= 0) remaining.splice(index, 1);
    }

    for (const tile of tiles) {
      expect(projected).toContainEqual(tile);
    }
    expect(fixture.foresight.rack_after).toEqual(remaining);
  });
});
