// Supabase in the browser, for the static GitHub Pages demo only (the server build uses
// src/lib/supabase/server.ts). Same approach as the Mariya Peeva site: the public
// (publishable) key is the only key in the browser, and Row Level Security in the database
// decides what each user may read or change. The session is kept in localStorage.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Role } from "@/lib/roles";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

export const AUTH_STORAGE_KEY = "malt-and-hops-auth";

let client: SupabaseClient | null = null;

/** The single browser client, or null when Supabase is not configured (sample-data build). */
export function browserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || typeof window === "undefined") return null;
  client ??= createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      // Confirmation and password-reset links come back with the session in the URL.
      detectSessionInUrl: true,
    },
  });
  return client;
}

export type BrowserUser = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: Role;
  /** Password ok, but the authenticator code is still missing (aal1 with a factor). */
  pending: boolean;
};

/** The signed-in user with their profile, or null. Reads the stored session (no network unless it must refresh). */
export async function currentBrowserUser(): Promise<BrowserUser | null> {
  const db = browserClient();
  if (!db) return null;
  const {
    data: { session },
  } = await db.auth.getSession();
  const user = session?.user;
  if (!user) return null;
  const [{ data: profile }, { data: aal }] = await Promise.all([
    db.from("profiles").select("full_name, phone, role").eq("id", user.id).maybeSingle(),
    db.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const meta = user.user_metadata as { full_name?: string; phone?: string } | undefined;
  return {
    id: user.id,
    email: user.email ?? "",
    full_name: profile?.full_name ?? meta?.full_name ?? "",
    phone: profile?.phone ?? meta?.phone ?? "",
    role: (profile?.role as Role) ?? "client",
    pending: aal?.currentLevel === "aal1" && aal?.nextLevel === "aal2",
  };
}

/** Only allow local redirects after login. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
