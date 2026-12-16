import { mkdir, readdir, rmdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { listReferenceIds, readReferenceFile, referenceFilePath } from "./reference-files.mjs";
import { getSupabase, hasSupabaseConfig } from "../db/supabase.js";

export type ReferenceKind = "fixture" | "gameplay";
export type ReferenceDocument = Record<string, unknown>;
export type DeleteReferenceResult = "deleted" | "missing" | "protected";

const tableName = "reference_documents";

export async function listReferenceDocuments(kind: ReferenceKind): Promise<Array<{ id: string; data: ReferenceDocument }>> {
  if (hasSupabaseConfig()) {
    const { data, error } = await getSupabase()
      .from(tableName)
      .select("document_id,data")
      .eq("kind", kind)
      .order("document_id");
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: String(row.document_id), data: row.data as ReferenceDocument }));
  }

  const ids = await listReferenceIds(kind);
  return Promise.all(ids.map(async (id) => ({ id, data: await readReferenceFile(kind, id) })));
}

export async function getReferenceDocument(kind: ReferenceKind, id: string): Promise<ReferenceDocument | null> {
  if (hasSupabaseConfig()) {
    const { data, error } = await getSupabase()
      .from(tableName)
      .select("data")
      .eq("kind", kind)
      .eq("document_id", id)
      .maybeSingle();
    if (error) throw error;
    return data?.data ? data.data as ReferenceDocument : null;
  }

  try {
    return await readReferenceFile(kind, id);
  } catch {
    return null;
  }
}

export async function saveReferenceDocument(kind: ReferenceKind, id: string, document: ReferenceDocument): Promise<void> {
  if (hasSupabaseConfig()) {
    const { error } = await getSupabase().from(tableName).upsert({
      kind,
      document_id: id,
      data: { ...document, origin: "site" },
      updated_at: new Date().toISOString(),
    }, { onConflict: "kind,document_id" });
    if (error) throw error;
    return;
  }

  const saved = { ...document, origin: "site" };
  await writeFile(referenceFilePath(kind, id), `${JSON.stringify(saved, null, 2)}\n`, "utf8");
}

export async function saveDraftIfCurrent(
  kind: ReferenceKind, id: string, document: ReferenceDocument, expectedRevision: number,
): Promise<ReferenceDocument | null> {
  const next = { ...document, origin: "site", revision: expectedRevision + 1 };
  if (hasSupabaseConfig()) {
    let query = getSupabase().from(tableName).update({
      data: next, updated_at: new Date().toISOString(),
    }).eq("kind", kind).eq("document_id", id);
    query = expectedRevision === 0
      ? query.is("data->>revision", null)
      : query.eq("data->>revision", String(expectedRevision));
    const { data, error } = await query.select("document_id");
    if (error) throw error;
    return data?.length ? next : null;
  }
  const current = await getReferenceDocument(kind, id);
  if (!current || (current.revision ?? 0) !== expectedRevision) return null;
  await saveReferenceDocument(kind, id, next);
  return next;
}

export async function createReferenceDocument(
  kind: ReferenceKind, id: string, document: ReferenceDocument,
): Promise<boolean> {
  if (hasSupabaseConfig()) {
    const { error } = await getSupabase().from(tableName).insert({
      kind, document_id: id, data: { ...document, origin: "site" }, updated_at: new Date().toISOString(),
    });
    if (error?.code === "23505") return false;
    if (error) throw error;
    return true;
  }
  try {
    if (kind === "gameplay") await mkdir(path.dirname(referenceFilePath(kind, id)), { recursive: true });
    const saved = { ...document, origin: "site" };
    await writeFile(referenceFilePath(kind, id), `${JSON.stringify(saved, null, 2)}\n`, { flag: "wx" });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
}

export async function deleteReferenceDocument(
  kind: ReferenceKind, id: string,
): Promise<DeleteReferenceResult> {
  if (hasSupabaseConfig()) {
    const { data, error } = await getSupabase().from(tableName).select("data")
      .eq("kind", kind).eq("document_id", id).maybeSingle();
    if (error) throw error;
    if (!data?.data) return "missing";
    if (data.data.origin !== "site") return "protected";
    const { data: deleted, error: deleteError } = await getSupabase().from(tableName).delete()
      .eq("kind", kind).eq("document_id", id).eq("data->>origin", "site").select("document_id");
    if (deleteError) throw deleteError;
    return deleted?.length ? "deleted" : "missing";
  }
  const file = referenceFilePath(kind, id);
  const current = await getReferenceDocument(kind, id);
  if (!current) return "missing";
  if (current.origin !== "site") return "protected";
  const entries = await readdir(path.dirname(file));
  if (entries.some((entry) => entry !== path.basename(file))) return "protected";
  await unlink(file);
  try { await rmdir(path.dirname(file)); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOTEMPTY") throw error;
  }
  return "deleted";
}
