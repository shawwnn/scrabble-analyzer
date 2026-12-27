import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (name: string) => JSON.parse(readFileSync(`screenshot-json/${name}.json`, "utf8"));

describe("screenshot game counting", () => {
  it("keeps each active or untracked pair in one game group", () => {
    const { groups, untrackedRepeatedPairs } = read("game-groups");
    const splits = read("splits");
    const active: number[] = [...splits.development, ...splits.holdout, ...splits.pending, ...(splits.release ?? [])];
    const grouped: number[] = groups.flatMap((group: { pairs: number[] }) => group.pairs);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort((a, b) => a - b)).toEqual([...active, ...untrackedRepeatedPairs].sort((a, b) => a - b));
    for (const group of groups) {
      expect(group.pairs).toContain(group.representative);
      expect(active).toContain(group.representative);
    }
  });

  it("counts successive positions once", () => {
    const { groups } = read("game-groups");
    const splits = read("splits");
    const tested = new Set<number>([...splits.development, ...splits.holdout]);
    const games = groups.filter((group: { pairs: number[] }) => group.pairs.some(id => tested.has(id)));
    expect(games).toHaveLength(22);
    expect(games.find((group: { pairs: number[] }) => group.pairs.includes(38)).pairs).toEqual([36, 38]);
    expect(games.find((group: { pairs: number[] }) => group.pairs.includes(35)).pairs).toEqual([6, 16, 28, 35, 39, 45]);
  });
});
