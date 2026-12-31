import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// SERVER ONLY. Service-role key bypasses RLS — never import this in client code,
// never prefix the key with NEXT_PUBLIC_, never commit its value.
export function supabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) throw new Error("Supabase server env not configured");
  return createClient(url, service, { auth: { persistSession: false } });
}
