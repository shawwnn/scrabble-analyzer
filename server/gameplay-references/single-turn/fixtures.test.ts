import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const directory = path.resolve(process.cwd(), "server/gameplay-references/single-turn");

describe("fixture completeness", () => {
  it("provides board and rack data for every JSON fixture", async () => {
    const files = (await readdir(directory)).filter((file) => file.endsWith("-board.json"));
    for (const file of files) {
      const fixture = JSON.parse(await readFile(path.join(directory, file), "utf8")) as Record<string, unknown>;
      expect(fixture.occupied_tiles, file).toBeDefined();
      expect(Array.isArray(fixture.rack), file).toBe(true);
      if (fixture.reviewed === true) {
        expect(fixture.user_suggested_best_word ?? fixture.user_suggested_best_move, file).toBeDefined();
      }
    }
  });
});
