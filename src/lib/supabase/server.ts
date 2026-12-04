import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/** Lightweight server-side client using the anon key (safe for read-only ops). */
export function createServerClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
