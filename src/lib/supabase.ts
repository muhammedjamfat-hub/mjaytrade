import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Browser client — anon key only, protected by Row Level Security.
// Returns null until NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY are configured,
// in which case the app runs in local demo mode.
let client: SupabaseClient | null | undefined;
export function supabaseBrowser(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && anon ? createClient(url, anon) : null;
  return client;
}
export const supabaseConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
