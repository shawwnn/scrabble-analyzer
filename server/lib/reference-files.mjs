import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export function referenceDirectory(kind, root = process.cwd()) {
  return path.join(root, "server/gameplay-references", kind === "fixture" ? "single-turn" : "multi-turn");
}

export function referenceFilePath(kind, id, root = process.cwd()) {
  const directory = referenceDirectory(kind, root);
  return kind === "fixture"
    ? path.join(directory, `${id}-board.json`)
    : path.join(directory, id, "game-data.json");
}

export async function listReferenceIds(kind, root = process.cwd()) {
  const entries = await readdir(referenceDirectory(kind, root), { withFileTypes: true });
  return entries
    .filter((entry) => kind === "fixture"
      ? entry.isFile() && entry.name.endsWith("-board.json")
      : entry.isDirectory())
    .map((entry) => kind === "fixture" ? entry.name.replace(/-board\.json$/, "") : entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export async function readReferenceFile(kind, id, root = process.cwd()) {
  return JSON.parse(await readFile(referenceFilePath(kind, id, root), "utf8"));
}
