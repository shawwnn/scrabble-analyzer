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
    rows.push({ kind, document_id: id, data: { ...await readReferenceFile(kind, id), origin: "git" } });
  }
}

const { data: existing, error: readError } = await client.from("reference_documents")
  .select("kind,document_id,data");
if (readError) throw readError;
const protectedIds = new Set((existing ?? [])
  .filter((row) => row.data?.origin === "site")
  .map((row) => `${row.kind}/${row.document_id}`));
const publish = rows.filter((row) => !protectedIds.has(`${row.kind}/${row.document_id}`));
if (publish.length) {
  const { error } = await client.from("reference_documents")
    .upsert(publish, { onConflict: "kind,document_id" });
  if (error) throw error;
}
console.log(`Seeded ${publish.length} reference documents; preserved ${rows.length - publish.length} site edits.`);
