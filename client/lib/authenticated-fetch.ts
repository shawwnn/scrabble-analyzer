import { supabase } from "@/lib/supabase";

export async function authenticatedRequest(path: string, init: RequestInit = {}): Promise<Response> {
  if (!supabase) throw new Error("Sign in to continue.");
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in to continue.");
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  headers.set("Authorization", `Bearer ${data.session.access_token}`);
  return fetch(path, { ...init, headers });
}
