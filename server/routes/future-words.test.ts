import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer } from "../index.js";

let server: ReturnType<ReturnType<typeof createServer>["listen"]>;
let url: string;

beforeAll(async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "future-words-"));
  writeFileSync(path.join(directory, "CSW2024.txt"), "BIDE\nABIDE\nABIDER\nBRIDE\nBIDEDEEARSTO\n");
  writeFileSync(path.join(directory, "NWL2023.txt"), "BIDE\nABIDE\nABIDER\n");
  vi.stubEnv("DICTIONARY_DIR", directory);
  server = createServer().listen(0);
  await once(server, "listening");
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/analyze/future-words`;
});

afterAll(() => { server.close(); vi.unstubAllEnvs(); });

async function search(maxBagTiles: number, bag = ["A", "R"]) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rack: [..."BIDEDE"], sequence: "BIDE", bag, dictionaries: ["CSW2024", "NWL2023"], maxBagTiles }),
  });
}

describe("POST /api/analyze/future-words", () => {
  it("sorts future words in either direction before paging", async () => {
    const post = (sort: "length" | "alphabetical", direction: "ascending" | "descending", offset = 0) => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rack: [..."BIDEDEE"], sequence: "BIDE", bag: [..."ARSTO"],
        dictionaries: ["CSW2024"], maxBagTiles: 5, sort, direction, offset,
      }),
    }).then((response) => response.json());
    const words = (body: { results: Array<{ words: Array<{ word: string }> }> }) =>
      body.results[0].words.map((entry) => entry.word);
    expect(words(await post("length", "ascending"))).toEqual(["BIDE", "ABIDE", "ABIDER", "BIDEDEEARSTO"]);
    expect(words(await post("length", "descending", 1))).toEqual(["ABIDER", "ABIDE", "BIDE"]);
    expect(words(await post("alphabetical", "descending"))).toEqual(["BIDEDEEARSTO", "BIDE", "ABIDER", "ABIDE"]);
    expect(words(await post("alphabetical", "ascending"))).toEqual(["ABIDE", "ABIDER", "BIDE", "BIDEDEEARSTO"]);
  });

  it("returns dictionary possibilities with required bag tiles, separate from moves", async () => {
    const response = await search(2);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.results[0].words.find((item: { word: string }) => item.word === "ABIDER")?.bagTiles).toEqual(["A", "R"]);
    expect(body.results[0].words.some((item: { word: string }) => item.word === "BRIDE")).toBe(false);
    expect(body.results[1].words.some((item: { word: string }) => item.word === "ABIDE")).toBe(true);
  });

  it("excludes two-bag-tile words when only one tile is selected", async () => {
    const body = await (await search(1)).json();
    expect(body.results[0].words.some((item: { word: string }) => item.word === "ABIDER")).toBe(false);
  });

  it("finds ABIDER from BIDEDEE with two available bag tiles among other tiles", async () => {
    const post = (maxBagTiles: number) => fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        rack: [..."BIDEDEE"], sequence: "BIDE", bag: [..."QXARST"],
        dictionaries: ["CSW2024"], maxBagTiles,
      }),
    });
    const two = await (await post(2)).json();
    expect(two.results[0].words.find((item: { word: string }) => item.word === "ABIDER")?.bagTiles)
      .toEqual(["A", "R"]);
    const one = await (await post(1)).json();
    expect(one.results[0].words.some((item: { word: string }) => item.word === "ABIDER")).toBe(false);
  });

  it("accepts BIDE from a seven-tile BIDEDEE rack with no bag tiles", async () => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rack: [..."BIDEDEE"], sequence: "BIDE", bag: [], dictionaries: ["CSW2024"], maxBagTiles: 0 }),
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.results[0].words.map((item: { word: string }) => item.word)).toContain("BIDE");
  });

  it("accepts five bag tiles and rejects six", async () => {
    const body = { rack: [..."BIDEDEE"], sequence: "BIDE", bag: [..."ARSTO"], dictionaries: ["CSW2024"], maxBagTiles: 5 };
    const post = (maxBagTiles: number) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, maxBagTiles }) });
    expect(((await (await post(5)).json()).results[0].words as Array<{ word: string }>).some((item) => item.word === "BIDEDEEARSTO")).toBe(true);
    expect((await post(6)).status).toBe(400);
  });
});
