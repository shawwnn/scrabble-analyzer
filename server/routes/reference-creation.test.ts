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
  saveReferenceDocument: vi.fn(async (kind: string, id: string, data: Record<string, unknown>) => {
    records.set(`${kind}/${id}`, data);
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

it("creates and saves a multi-turn draft", async () => {
  const path = `${baseUrl}/api/gameplay-references`;
  const game = { gameId: "full-game-001", title: "Game", turns: [] };
  expect((await fetch(path, { method: "POST", headers: {
    "Content-Type": "application/json", Authorization: "Bearer valid",
  }, body: JSON.stringify(game) })).status).toBe(201);
  expect((await (await fetch(`${path}/full-game-001`)).json()).status).toBe("draft");
});
