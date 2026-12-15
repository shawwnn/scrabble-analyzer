import "dotenv/config";
import { listReferenceIds, readReferenceFile } from "../server/lib/reference-files.mjs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");

const client = createClient(url, key);
const rows = [];

for (const kind of ["fixture", "gameplay"]) {
  for (const id of await listReferenceIds(kind)) {
    rows.push({ kind, document_id: id, data: await readReferenceFile(kind, id) });
  }
}

const { error } = await client.from("reference_documents").upsert(rows, { onConflict: "kind,document_id" });
if (error) throw error;
console.log(`Seeded ${rows.length} reference documents.`);
