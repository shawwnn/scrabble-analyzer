import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  duplicateBoardKeys,
  parsePosition,
  parseWildcardCoordinates,
  type Position,
} from "./evaluation.ts";

export type ScreenshotFixture = {
  id: number;
  imagePath: string;
  expected: Position;
  wildcardCoordinates: string[];
};

const DATASET_DIRECTORY = dirname(fileURLToPath(import.meta.url));

function readReference(path: string): Position {
  const source = readFileSync(path, "utf8");
  const duplicates = duplicateBoardKeys(source);
  if (duplicates.length) throw new Error(`Duplicate board keys in ${path}: ${duplicates.join(", ")}`);
  return parsePosition(JSON.parse(source));
}

function splitIds(directory: string, split: "development" | "holdout"): number[] {
  const raw: unknown = JSON.parse(readFileSync(join(directory, "splits.json"), "utf8"));
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid fixture split manifest.");
  const development = (raw as Record<string, unknown>).development;
  const holdout = (raw as Record<string, unknown>).holdout;
  const pending = (raw as Record<string, unknown>).pending ?? [];
  if (!Array.isArray(development) || !Array.isArray(holdout) || !Array.isArray(pending)) throw new Error("Fixture splits must be arrays.");
  const release = (raw as Record<string, unknown>).release ?? [];
  if (!Array.isArray(release)) throw new Error("Release split must be an array.");
  const all = [...development, ...holdout, ...pending, ...release];
  if (!all.length || all.some((id) => !Number.isInteger(id) || id < 1) || new Set(all).size !== all.length) {
    throw new Error("Fixture split IDs must be unique positive integers.");
  }
  const fileIds = readdirSync(directory)
    .map((name) => /^(\d+)-board-rack-json\.json$/.exec(name))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]))
    .sort((a, b) => a - b);
  const groups = JSON.parse(readFileSync(join(directory, "game-groups.json"), "utf8"));
  const archived = new Set<number>(groups.untrackedRepeatedPairs);
  const activeFiles = fileIds.filter(id => !archived.has(id));
  if (all.some(id => archived.has(id)) || activeFiles.length !== all.length || activeFiles.some(id => !all.includes(id))) {
    throw new Error(`Expected each active screenshot/JSON pair to appear once in splits.json in ${directory}.`);
  }
  return (split === "development" ? development : holdout) as number[];
}

function loadSplitFixtures(directory: string, split: "development" | "holdout"): ScreenshotFixture[] {
  const wildcardLabels: unknown = JSON.parse(readFileSync(join(directory, "wildcards.json"), "utf8"));
  const fixtures: ScreenshotFixture[] = [];
  const ids = splitIds(directory, split);
  for (const id of ids) {
    const prefix = `${id}-board-rack`;
    const imagePath = join(directory, `${prefix}-screenshot.jpg`);
    const signature = readFileSync(imagePath).subarray(0, 3);
    if (signature[0] !== 0xff || signature[1] !== 0xd8 || signature[2] !== 0xff) {
      throw new Error(`Pair ${id} input is not a JPEG image.`);
    }
    const expected = readReference(join(directory, `${prefix}-json.json`));
    fixtures.push({
      id,
      imagePath,
      expected,
      wildcardCoordinates: parseWildcardCoordinates(wildcardLabels, id, expected.board),
    });
  }
  return fixtures;
}

export function loadFixtures(directory = DATASET_DIRECTORY): ScreenshotFixture[] {
  return loadSplitFixtures(directory, "development");
}

export function loadHoldoutFixtures(directory = DATASET_DIRECTORY): ScreenshotFixture[] {
  return loadSplitFixtures(directory, "holdout");
}
