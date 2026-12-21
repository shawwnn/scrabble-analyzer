import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer } from "../index";
import type { HookDetectorResponse } from "../../shared/hook-detector";

let server: Server;
let directory: string;
let url: string;

beforeAll(async () => {
  directory = mkdtempSync(path.join(tmpdir(), "hook-detector-"));
  writeFileSync(path.join(directory, "CSW2024.txt"), "ABCDEFGH\n");
  writeFileSync(path.join(directory, "NWL2023.txt"), "ABCDEFGI\n");
  vi.stubEnv("DICTIONARY_DIR", directory);
  server = createServer().listen(0);
  await once(server, "listening");
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/hook-detector`;
});

afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

function post(body: unknown) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("hook detector endpoint", () => {
  it("returns dictionary-specific straight lines without requiring a rack", async () => {
    const board = [{ row: 7, col: 7, letter: "A" }];
    const response = await post({ board, dictionary: "CSW2024" });
    expect(response.status).toBe(200);
    const body = (await response.json()) as HookDetectorResponse;
    expect(body.lines.map((line) => line.direction)).toEqual([
      "horizontal",
      "vertical",
    ]);
    const other = (await (
      await post({ board, dictionary: "NWL2023" })
    ).json()) as HookDetectorResponse;
    expect(other.lines[0].exampleWord).toBe("ABCDEFGI");
  });

  it("rejects invalid coordinates, duplicate tiles, and disconnected boards", async () => {
    expect(
      (await post({ board: [{ row: 15, col: 0, letter: "A" }] })).status,
    ).toBe(400);
    const tile = { row: 7, col: 7, letter: "A" };
    expect((await post({ board: [tile, tile] })).status).toBe(400);
    expect(
      (await post({ board: [tile, { row: 0, col: 0, letter: "B" }] })).status,
    ).toBe(400);
  });
});
