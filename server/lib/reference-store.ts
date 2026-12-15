import { writeFile } from "node:fs/promises";
import { listReferenceIds, readReferenceFile, referenceFilePath } from "./reference-files.mjs";
import { getSupabase, hasSupabaseConfig } from "../db/supabase.js";

export type ReferenceKind = "fixture" | "gameplay";
export type ReferenceDocument = Record<string, unknown>;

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
      data: document,
      updated_at: new Date().toISOString(),
    }, { onConflict: "kind,document_id" });
    if (error) throw error;
    return;
  }

  await writeFile(referenceFilePath(kind, id), `${JSON.stringify(document, null, 2)}\n`, "utf8");
}
