import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { listReferenceIds, readReferenceFile, referenceFilePath } from "./reference-files.mjs";
import {
  createReferenceDocument, deleteReferenceDocument, getReferenceDocument, listReferenceDocuments,
  saveDraftIfCurrent, saveReferenceDocument,
} from "./reference-store";

vi.mock("../db/supabase.js", () => ({ hasSupabaseConfig: () => false, getSupabase: vi.fn() }));

const temporaryRoots: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("gameplay reference storage", () => {
  it("discovers and updates both formats without changing document IDs", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "scrabble-references-"));
    temporaryRoots.push(root);
    const single = path.join(root, "server/gameplay-references/single-turn");
    const multi = path.join(root, "server/gameplay-references/multi-turn/full-game-001");
    await mkdir(path.join(single, "foresight-incidents"), { recursive: true });
    await mkdir(multi, { recursive: true });
    await writeFile(path.join(single, "foresight-neolith-m2-board.json"), '{"reviewed":false}');
    await writeFile(path.join(single, "foresight-incidents", "incident.json"), "{}");
    await writeFile(path.join(multi, "game-data.json"), '{"turns":[]}');
    vi.spyOn(process, "cwd").mockReturnValue(root);

    expect(await listReferenceIds("fixture")).toEqual(["foresight-neolith-m2"]);
    expect(await listReferenceIds("gameplay")).toEqual(["full-game-001"]);
    expect(await listReferenceDocuments("fixture")).toEqual([
      { id: "foresight-neolith-m2", data: { reviewed: false } },
    ]);
    expect(await listReferenceDocuments("gameplay")).toEqual([
      { id: "full-game-001", data: { turns: [] } },
    ]);
    expect(await getReferenceDocument("fixture", "missing")).toBeNull();
    expect(await createReferenceDocument("fixture", "foresight-neolith-m2", {})).toBe(false);
    expect(await createReferenceDocument("fixture", "new-position", { rack: [] })).toBe(true);
    expect(await getReferenceDocument("fixture", "new-position")).toEqual({ rack: [], origin: "site" });
    await saveReferenceDocument("fixture", "foresight-neolith-m2", { reviewed: true });
    await saveReferenceDocument("gameplay", "full-game-001", { turns: [1] });
    expect(JSON.parse(await readFile(referenceFilePath("fixture", "foresight-neolith-m2"), "utf8")))
      .toEqual({ reviewed: true, origin: "site" });
    expect(await readReferenceFile("gameplay", "full-game-001")).toEqual({ turns: [1], origin: "site" });
    expect(await createReferenceDocument("gameplay", "full-game-002", { turns: [] })).toBe(true);
    expect(await getReferenceDocument("gameplay", "full-game-002")).toEqual({ turns: [], origin: "site" });
    expect(await deleteReferenceDocument("gameplay", "full-game-002")).toBe("deleted");
    expect(await getReferenceDocument("gameplay", "full-game-002")).toBeNull();
    await writeFile(path.join(multi, "game-record.md"), "protected");
    expect(await deleteReferenceDocument("gameplay", "full-game-001")).toBe("protected");
    expect(await getReferenceDocument("gameplay", "full-game-001")).toEqual({ turns: [1], origin: "site" });
  });

  it("keeps checked-in references readable by the shared discovery used for seeding", async () => {
    for (const kind of ["fixture", "gameplay"] as const) {
      const ids = await listReferenceIds(kind);
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        expect(id).toMatch(/^[a-z0-9-]+$/);
        expect(await readReferenceFile(kind, id)).toEqual(expect.any(Object));
      }
    }
  });

  it("rejects a stale local draft write without changing the saved file", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "scrabble-revisions-"));
    temporaryRoots.push(root);
    await mkdir(path.join(root, "server/gameplay-references/single-turn"), { recursive: true });
    vi.spyOn(process, "cwd").mockReturnValue(root);
    expect(await createReferenceDocument("fixture", "revision-test", { reason: "First", revision: 1 })).toBe(true);
    expect((await saveDraftIfCurrent("fixture", "revision-test", { reason: "New" }, 1))?.revision).toBe(2);
    expect(await saveDraftIfCurrent("fixture", "revision-test", { reason: "Stale" }, 1)).toBeNull();
    expect((await getReferenceDocument("fixture", "revision-test"))?.reason).toBe("New");
  });
});
