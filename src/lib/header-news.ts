// What the profile icon in the header needs to decide whether to show its dot.
// Shared by the server action (src/lib/actions/public.ts) and the static demo's
// browser version (src/lib/static/public-actions.ts). Imports use the @/ alias:
// the static build copies files that import this one.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContactMessage, KegRequest, Reservation } from "@/lib/types";

/** Session info for the header icon. */
export type HeaderMe = {
  id: string;
  name: string;
  role: string;
  /** Staff and admins: new reservations, keg requests and unread messages waiting in the panel. */
  pending: number;
  /** Clients: status of each own reservation ("r:<id>") and keg request ("k:<id>"). */
  mine: Record<string, string>;
};

/** Same rules as the admin panel's badges (summarize() in src/lib/admin/db-repo.ts). */
export function countPending(reservations: Pick<Reservation, "status" | "date">[], kegs: Pick<KegRequest, "status">[], messages: Pick<ContactMessage, "handled">[], today: string) {
  return (
    reservations.filter((r) => r.status === "new" && r.date >= today).length +
    kegs.filter((k) => k.status === "new").length +
    messages.filter((m) => !m.handled).length
  );
}

/** Staff/admin count from Supabase: three head-only counts, no rows are sent. A failed count adds 0. */
export async function fetchPending(db: SupabaseClient, today: string): Promise<number> {
  const counts = await Promise.all([
    db.from("reservations").select("id", { count: "exact", head: true }).eq("status", "new").gte("date", today),
    db.from("keg_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
    db.from("contact_messages").select("id", { count: "exact", head: true }).eq("handled", false),
  ]);
  return counts.reduce((n, c) => n + (c.error ? 0 : (c.count ?? 0)), 0);
}

export function statusMap(reservations: Pick<Reservation, "id" | "status">[], kegs: Pick<KegRequest, "id" | "status">[]) {
  const mine: Record<string, string> = {};
  for (const r of reservations) mine[`r:${r.id}`] = r.status;
  for (const k of kegs) mine[`k:${k.id}`] = k.status;
  return mine;
}

/** A client's own statuses from Supabase (RLS limits the rows to their own). */
export async function fetchMine(db: SupabaseClient, userId: string): Promise<Record<string, string>> {
  const [res, kegs] = await Promise.all([
    db.from("reservations").select("id, status").eq("user_id", userId).limit(50),
    db.from("keg_requests").select("id, status").eq("user_id", userId).limit(50),
  ]);
  return statusMap((res.data as Pick<Reservation, "id" | "status">[]) ?? [], (kegs.data as Pick<KegRequest, "id" | "status">[]) ?? []);
}

/**
 * True when the bar changed something the client has not seen in their profile yet:
 * a status that differs from the one they last saw, or a request they never saw that is
 * no longer "new" (e.g. sent from another device and already confirmed). Their own fresh
 * requests ("new") are not news to them.
 */
export function hasUnseen(mine: Record<string, string>, seen: Record<string, string>): boolean {
  return Object.entries(mine).some(([key, status]) => (key in seen ? seen[key] !== status : status !== "new"));
}
