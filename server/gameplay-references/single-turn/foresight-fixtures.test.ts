import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { standardTileDistribution } from "../../../shared/tiles";

const offensiveFixtures = [
  "foresight-um-i8-board.json",
  "foresight-qi-k7-board.json",
  "foresight-gor-j8-board.json",
  "foresight-ava-i2-board.json",
  "foresight-rzo-h6-board.json",
  "foresight-hierodule-f8-board.json",
];
const defensiveFixtures = [
  "foresight-neolith-m2-board.json",
  "foresight-defensive-citola-j2-board.json",
];

describe("offensive Foresight fixture contract", () => {
  it.each(offensiveFixtures)("preserves the training fields in %s", (file) => {
    const fixture = JSON.parse(
      readFileSync(new URL(`./${file}`, import.meta.url), "utf8"),
    );
    expect(fixture.is_foresight).toBe(true);
    expect(fixture.reviewed).toBe(false);
    expect(fixture.foresight.board_coordinates).toEqual(fixture.occupied_tiles);
    expect(fixture.foresight.rack_before).toEqual(fixture.rack);
    expect(fixture.foresight.rack_after).toEqual(expect.any(Array));
    expect(fixture.foresight.submitted_play.word).toEqual(expect.any(String));
    expect(fixture.foresight.reason).toEqual(expect.any(String));
    expect(fixture.foresight.favorable_tile_draws).toEqual(expect.any(Array));
  });
});

describe("defensive Foresight fixture contract", () => {
  it.each(defensiveFixtures)("preserves defensive evidence in %s", (file) => {
    const fixture = JSON.parse(
      readFileSync(new URL(`./${file}`, import.meta.url), "utf8"),
    );
    expect(fixture.is_foresight).toBe(true);
    expect(fixture.reviewed).toBe(false);
    expect(fixture.foresight.defensive_observation).toEqual(
      expect.objectContaining({
        blocked_access_after: expect.any(Object),
        remaining_access_after: expect.any(Array),
        confidence: expect.any(String),
      }),
    );
  });

  it("records the IVY live-hook incident and its unseen-tile counts", () => {
    const fixture = JSON.parse(
      readFileSync(
        new URL(
          "./foresight-incidents/foresight-defensive-ivy-live-hooks.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const unseen = { ...standardTileDistribution };
    for (const letter of [
      ...Object.values(fixture.occupied_tiles),
      ...fixture.rack,
    ]) {
      unseen[letter] -= 1;
    }
    const expected = fixture.foresight.defensive_observation.expected_threats;
    expect(fixture.reviewed).toBe(false);
    expect(fixture.foresight.submitted_play.start_coord).toBe("M2");
    expect(fixture.foresight.rack_after).toEqual(["L", "B", "T", "R"]);
    expect(unseen.T).toBe(expected[0].unseen_tile_count);
    expect(unseen.J).toBe(expected[1].unseen_tile_count);
    const unseenTotal = Object.values(unseen).reduce(
      (sum, count) => sum + count,
      0,
    );
    expect(unseenTotal).toBe(expected[0].unseen_tile_total);
    expect(expected[0].tile_availability_probability).toBeCloseTo(
      unseen.T / unseenTotal,
    );
    expect(expected[1].tile_availability_probability).toBeCloseTo(
      unseen.J / unseenTotal,
    );
    expect(expected.map(({ word }) => word)).toEqual(["TIVY", "JIVY"]);
  });
});
