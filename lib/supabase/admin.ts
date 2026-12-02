import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Service client: passes RLS, so it is only for the server's own jobs (the notification crons),
 * never for a request on someone's behalf. SUPABASE_SECRET_KEY lives only on the server (Vercel).
 */
export function createSupabaseAdmin(): SupabaseClient<Database> {
  const { url } = supabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY não configurada no servidor (veja o README).");
  return createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
