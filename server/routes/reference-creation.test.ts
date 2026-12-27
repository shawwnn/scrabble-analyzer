import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const records = vi.hoisted(() => new Map<string, Record<string, unknown>>());
vi.mock("../lib/reference-store.js", () => ({
  listReferenceDocuments: vi.fn(async (kind: string) => [...records.entries()]
    .filter(([key]) => key.startsWith(`${kind}/`))
    .map(([key, data]) => ({ id: key.split("/")[1], data }))),
  getReferenceDocument: vi.fn(async (kind: string, id: string) => records.get(`${kind}/${id}`) ?? null),
  createReferenceDocument: vi.fn(async (kind: string, id: string, data: Record<string, unknown>) => {
    const key = `${kind}/${id}`;
    if (records.has(key)) return false;
    records.set(key, data);
    return true;
  }),
  deleteReferenceDocument: vi.fn(async (kind: string, id: string) => {
    const key = `${kind}/${id}`;
    const current = records.get(key);
    if (!current) return "missing";
    if (current.origin !== "site") return "protected";
    records.delete(key);
    return "deleted";
  }),
  saveReferenceDocument: vi.fn(async (kind: string, id: string, data: Record<string, unknown>) => {
    records.set(`${kind}/${id}`, data);
  }),
  saveDraftIfCurrent: vi.fn(async (kind: string, id: string, data: Record<string, unknown>, revision: number) => {
    const key = `${kind}/${id}`;
    const current = records.get(key);
    if (!current || (current.revision ?? 0) !== revision) return null;
    const saved = { ...data, revision: revision + 1 };
    records.set(key, saved);
    return saved;
  }),
}));
vi.mock("../middleware/auth.js", () => ({
  requireOwner: (req: { header: (name: string) => string | undefined }, res: {
    status: (code: number) => { json: (data: unknown) => void };
  }, next: () => void) => req.header("authorization") === "Bearer valid"
    ? next() : res.status(401).json({ error: "Authentication is required." }),
}));
import { createServer } from "../index.js";
let server: Server;
let baseUrl: string;
beforeAll(async () => {
  server = createServer().listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

it("requires authentication and creates an unreviewed single-turn reference once", async () => {
  const body = { id: "rack-ae", title: "AE", occupied_tiles: { H8: "A" }, rack: ["A", "E"] };
  const path = `${baseUrl}/api/fixtures`;
  const request = (auth: boolean) => fetch(path, { method: "POST", headers: {
    "Content-Type": "application/json", ...(auth && { Authorization: "Bearer valid" }),
  }, body: JSON.stringify(body) });
  expect((await request(false)).status).toBe(401);
  expect((await request(true)).status).toBe(201);
  expect((await request(true)).status).toBe(409);
  expect((await (await fetch(`${path}/rack-ae`)).json()).fixture.reviewed).toBe(false);
});

it("makes a screenshot reference and its wildcards available to the single-turn list", async () => {
  const path = `${baseUrl}/api/fixtures`;
  const body = {
    id: "screenshot-ne-seaiu", title: "NESEAIU",
    occupied_tiles: { H8: "A", I8: { letter: "T", blank: true } },
    rack: ["N", "E", "S", "E", "A", "I", "U"],
  };
  const created = await fetch(path, { method: "POST", headers: {
    "Content-Type": "application/json", Authorization: "Bearer valid",
  }, body: JSON.stringify(body) });
  expect(created.status).toBe(201);
  const saved = await (await fetch(`${path}/${body.id}`)).json();
  expect(saved.fixture).toMatchObject({
    title: body.title, occupied_tiles: body.occupied_tiles, rack: body.rack, reviewed: false,
  });
  const list = await (await fetch(`${path}?status=not-reviewed`)).json();
  expect(list.fixtures).toContain(body.id);
  expect(list.titles[body.id]).toBe(body.title);
});

it("creates and saves a multi-turn draft", async () => {
  const path = `${baseUrl}/api/gameplay-references`;
  const game = { gameId: "full-game-001", title: "Game", turns: [] };
  expect((await fetch(path, { method: "POST", headers: {
    "Content-Type": "application/json", Authorization: "Bearer valid",
  }, body: JSON.stringify(game) })).status).toBe(201);
  expect((await (await fetch(`${path}/full-game-001`)).json()).status).toBe("draft");
});

it("protects Git references and deletes site-owned drafts", async () => {
  const path = `${baseUrl}/api/gameplay-references`;
  records.set("gameplay/full-game-004", { origin: "git", turns: [] });
  records.set("gameplay/full-game-005", { origin: "site", turns: [] });
  const headers = { Authorization: "Bearer valid" };
  const listing = await (await fetch(path)).json() as { games: Array<{ gameId: string; canDelete?: boolean }> };
  expect(listing.games.find((game) => game.gameId === "full-game-004")?.canDelete).toBe(false);
  expect(listing.games.find((game) => game.gameId === "full-game-005")?.canDelete).toBe(true);
  expect((await fetch(`${path}/full-game-004`, { method: "DELETE" })).status).toBe(401);
  expect((await fetch(`${path}/full-game-004`, { method: "DELETE", headers })).status).toBe(409);
  expect((await fetch(`${path}/full-game-005`, { method: "DELETE", headers })).status).toBe(204);
  expect((await fetch(`${path}/full-game-005`, { method: "DELETE", headers })).status).toBe(404);
});

it("rejects missing play type, stale revisions, and implicit review", async () => {
  const path = `${baseUrl}/api/fixtures/rack-ae/draft`;
  const save = (revision: number, note: string, playType?: string) => fetch(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: "Bearer valid" },
    body: JSON.stringify({ occupied_tiles: { H8: "A" }, rack: ["A"], revision,
      foresight_note: note, play_type: playType }),
  });
  expect((await save(1, "Block lane")).status).toBe(422);
  expect((await save(1, "Block lane", "defensive")).status).toBe(200);
  expect((await save(1, "Old edit", "defensive")).status).toBe(409);
  expect(records.get("fixture/rack-ae")?.reviewed).toBe(false);
});

it("keeps the newer game draft when a stale save arrives", async () => {
  const path = `${baseUrl}/api/gameplay-references/full-game-001`;
  const save = (revision: number, title: string) => fetch(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: "Bearer valid" },
    body: JSON.stringify({ gameId: "full-game-001", title, turns: [], revision }),
  });
  expect((await save(1, "Newer game")).status).toBe(200);
  expect((await save(1, "Older game")).status).toBe(409);
  expect(records.get("gameplay/full-game-001")?.title).toBe("Newer game");
});

it("saves a multi-turn draft with an unfinished Foresight note", async () => {
  const path = `${baseUrl}/api/gameplay-references`;
  const headers = { "Content-Type": "application/json", Authorization: "Bearer valid" };
  const game = { gameId: "full-game-003", title: "Draft", turns: [
    { turn: 1, player: "You", foresight_note: "Keep the lane open" },
  ] };
  expect((await fetch(path, { method: "POST", headers, body: JSON.stringify(game) })).status).toBe(201);
});

it("requires an explicit transition to reopen a reviewed position", async () => {
  const key = "fixture/rack-ae";
  records.set(key, { ...records.get(key), reviewed: true, revision: 2 });
  const path = `${baseUrl}/api/fixtures/rack-ae/draft`;
  const save = (reopen: boolean) => fetch(path, { method: "PUT", headers: {
    "Content-Type": "application/json", Authorization: "Bearer valid",
  }, body: JSON.stringify({ occupied_tiles: { H8: "A" }, rack: ["A"], revision: 2, reopen }) });
  expect((await save(false)).status).toBe(409);
  expect((await save(true)).status).toBe(200);
  expect(records.get(key)?.reviewed).toBe(false);
});

it("advances the revision when a position is reviewed", async () => {
  const path = `${baseUrl}/api/fixtures/rack-ae`;
  const response = await fetch(path, { method: "PUT", headers: {
    "Content-Type": "application/json", Authorization: "Bearer valid",
  }, body: JSON.stringify({ occupied_tiles: { H8: "A" }, rack: ["A"], reviewed: true }) });
  expect(response.status).toBe(200);
  expect((await response.json()).fixture.revision).toBe(4);
  expect(records.get("fixture/rack-ae")?.reviewed).toBe(true);
});

it("updates a newly created game repeatedly without creating a duplicate", async () => {
  const path = `${baseUrl}/api/gameplay-references`;
  const headers = { "Content-Type": "application/json", Authorization: "Bearer valid" };
  const game = { gameId: "full-game-002", title: "Draft", turns: [] };
  expect((await fetch(path, { method: "POST", headers, body: JSON.stringify(game) })).status).toBe(201);
  for (const revision of [1, 2]) {
    const response = await fetch(`${path}/full-game-002`, { method: "PUT", headers,
      body: JSON.stringify({ ...game, title: `Draft ${revision}`, revision }) });
    expect(response.status).toBe(200);
    expect((await response.json()).revision).toBe(revision + 1);
  }
  expect(records.get("gameplay/full-game-002")?.title).toBe("Draft 2");
});
