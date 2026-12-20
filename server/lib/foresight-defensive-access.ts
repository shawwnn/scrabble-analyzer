import { getPremium } from "../../shared/premiums.js";
import { BOARD_SIZE, CENTER, inBounds, type Grid } from "./board.js";
import type { Dictionary } from "./dictionary.js";
import { canFillLane } from "./foresight-defensive-lanes.js";
import { computeCrossMasks } from "./movegen.js";
import { RACK_SIZE } from "./score.js";

export function countAccess(grid: Grid, dictionary: Dictionary, counts: ReadonlyMap<string, number>) {
  const pool = new Map(counts);
  const access = { rowOne: 0, seven: 0, columns: Array<number>(BOARD_SIZE).fill(0) };
  const opening = !grid.some((row) => row.some(Boolean));
  for (const [dr, dc] of [[0, 1], [1, 0]]) {
    const masks = computeCrossMasks(grid, dictionary, dc, dr);
    grid.forEach((line, row) => line.forEach((_, col) => {
      if (grid[row - dr]?.[col - dc]) return;
      const lane: (string | number)[] = [];
      let tiles = 0, connected = false, triple = false;
      for (let r = row, c = col; inBounds(r, c); r += dr, c += dc) {
        const fixed = grid[r][c];
        if (!fixed) {
          if (++tiles > RACK_SIZE || !masks[r][c]) break;
          triple ||= row === 0 && dr === 0 && getPremium(r, c) === "tw";
        }
        connected ||= !!(fixed || grid[r - dc]?.[c - dr] || grid[r + dc]?.[c + dr]);
        connected ||= opening && r === CENTER && c === CENTER;
        lane.push(fixed?.letter ?? masks[r][c]);
        if (!connected || lane.length < 2 || grid[r + dr]?.[c + dc]) continue;
        if (!triple && tiles !== RACK_SIZE) continue;
        if (!canFillLane(lane, dictionary.root, pool)) continue;
        if (triple) access.rowOne++;
        if (tiles === RACK_SIZE) {
          access.seven++;
          if (dr) access.columns[col]++;
        }
      }
    }));
  }
  return access;
}
