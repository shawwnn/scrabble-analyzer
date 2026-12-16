import { expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  revision: 1,
  calls: [] as Array<[string, unknown]>,
  error: null as Error | null,
  documentOrigin: null as "site" | "git" | null,
  deleteAffected: false,
}));

vi.mock("../db/supabase.js", () => ({
  hasSupabaseConfig: () => true,
  getSupabase: () => ({ from: (table: string) => {
    state.calls.push(["from", table]);
    const query = {
      update: (value: unknown) => { state.calls.push(["update", value]); return query; },
      eq: (key: string, value: unknown) => { state.calls.push([key, value]); return query; },
      is: (key: string, value: unknown) => { state.calls.push([key, value]); return query; },
      delete: () => { state.calls.push(["delete", true]); return query; },
      maybeSingle: async () => ({
        data: state.documentOrigin ? { data: { origin: state.documentOrigin } } : null,
        error: state.error,
      }),
      select: (columns?: string) => columns === "data" ? query : Promise.resolve({
        data: state.deleteAffected || (() => {
          const value = [...state.calls].reverse().find(([key]) => key === "data->>revision")?.[1];
          return value === String(state.revision) || (value === null && state.revision === 0);
        })() ? [{ document_id: "game" }] : [],
        error: state.error,
      }),
    };
    return query;
  } }),
}));

import { deleteReferenceDocument, saveDraftIfCurrent } from "./reference-store";

it("guards Supabase draft updates by kind, id, and revision", async () => {
  state.calls = [];
  state.revision = 1;
  const saved = await saveDraftIfCurrent("gameplay", "game", { title: "Edited" }, 1);
  expect(saved).toMatchObject({ title: "Edited", origin: "site", revision: 2 });
  expect(state.calls).toContainEqual(["from", "reference_documents"]);
  expect(state.calls).toContainEqual(["kind", "gameplay"]);
  expect(state.calls).toContainEqual(["document_id", "game"]);
  expect(state.calls).toContainEqual(["data->>revision", "1"]);
  expect(await saveDraftIfCurrent("gameplay", "game", { title: "Stale" }, 0)).toBeNull();
  state.revision = 0;
  expect((await saveDraftIfCurrent("gameplay", "game", {}, 0))?.revision).toBe(1);
  state.error = new Error("write failed");
  await expect(saveDraftIfCurrent("gameplay", "game", {}, 0)).rejects.toThrow("write failed");
});

it("scopes Supabase deletion to site-owned references", async () => {
  state.calls = [];
  state.error = null;
  state.documentOrigin = "site";
  state.deleteAffected = true;
  expect(await deleteReferenceDocument("gameplay", "game")).toBe("deleted");
  expect(state.calls).toContainEqual(["data->>origin", "site"]);
  state.documentOrigin = "git";
  expect(await deleteReferenceDocument("gameplay", "game")).toBe("protected");
  state.documentOrigin = null;
  expect(await deleteReferenceDocument("gameplay", "game")).toBe("missing");
});
