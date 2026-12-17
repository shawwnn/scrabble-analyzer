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

export function loadFixtures(directory = DATASET_DIRECTORY): ScreenshotFixture[] {
  const wildcardLabels: unknown = JSON.parse(readFileSync(join(directory, "wildcards.json"), "utf8"));
  const fixtures: ScreenshotFixture[] = [];
  const ids = readdirSync(directory)
    .map((name) => /^(\d+)-board-rack-json\.json$/.exec(name))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]))
    .sort((a, b) => a - b);
  if (!ids.length || ids.some((id, index) => id !== index + 1)) {
    throw new Error(`Expected consecutively numbered screenshot/JSON pairs in ${directory}.`);
  }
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

export function loadHoldoutFixtures(): ScreenshotFixture[] {
  return loadFixtures(join(DATASET_DIRECTORY, "holdout"));
}
