import { readFileSync } from "node:fs";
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
  for (let id = 1; id <= 5; id++) {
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
