import "server-only";
// Admin view of the audit log ("Журнал на действията"). Supabase: RLS lets only admins read
// it; the app can never change or delete rows. Demo mode: the in-memory log in demo-security.
import { demoAuditRows, demoAuditVerify } from "../demo-security";
import type { AuditValue } from "../security/audit-format";
import { serverClient } from "../supabase/server";
import { listUsers } from "./repo";

export type AuditRow = {
  id: number;
  at: string;
  actor_type: string;
  actor_id: string | null;
  session_ref: string | null;
  ip: string | null;
  user_agent: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  result: "success" | "failure" | "blocked";
  reason: string | null;
  data: Record<string, AuditValue>;
  request_id?: string | null;
};

export type AuditFilters = {
  from?: string;
  to?: string;
  actor?: string;
  action?: string;
  result?: string;
  target?: string;
};

export const AUDIT_PAGE_SIZE = 50;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

/** Only well-formed filter values reach the query. */
export function cleanFilters(sp: Record<string, string | string[] | undefined>): AuditFilters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const f: AuditFilters = {};
  if (DATE.test(one("from"))) f.from = one("from");
  if (DATE.test(one("to"))) f.to = one("to");
  if (UUID.test(one("actor"))) f.actor = one("actor");
  if (/^[a-z_.0-9]{1,60}$/.test(one("action"))) f.action = one("action");
  if (["success", "failure", "blocked"].includes(one("result"))) f.result = one("result");
  if (/^[a-z_]{1,40}$/.test(one("target"))) f.target = one("target");
  return f;
}

/** Sofia midnight is close enough to UTC midnight for a filter; "to" includes the whole day. */
const dayStart = (d: string) => `${d}T00:00:00Z`;
const dayEnd = (d: string) => `${d}T23:59:59.999Z`;

function matches(r: AuditRow, f: AuditFilters): boolean {
  if (f.from && r.at < dayStart(f.from)) return false;
  if (f.to && r.at > dayEnd(f.to)) return false;
  if (f.actor && r.actor_id !== f.actor) return false;
  if (f.action && !r.action.startsWith(f.action)) return false;
  if (f.result && r.result !== f.result) return false;
  if (f.target && r.target_type !== f.target) return false;
  return true;
}

export async function listAudit(f: AuditFilters, page: number, pageSize = AUDIT_PAGE_SIZE): Promise<{ rows: AuditRow[]; total: number }> {
  const db = await serverClient();
  if (!db) {
    const all = (demoAuditRows() as AuditRow[]).filter((r) => matches(r, f)).reverse();
    return { rows: all.slice(page * pageSize, (page + 1) * pageSize), total: all.length };
  }
  let q = db
    .from("audit_log")
    .select("id, at, actor_type, actor_id, session_ref, ip, user_agent, action, target_type, target_id, result, reason, data, request_id", { count: "exact" });
  if (f.from) q = q.gte("at", dayStart(f.from));
  if (f.to) q = q.lte("at", dayEnd(f.to));
  if (f.actor) q = q.eq("actor_id", f.actor);
  if (f.action) q = q.like("action", `${f.action}%`);
  if (f.result) q = q.eq("result", f.result);
  if (f.target) q = q.eq("target_type", f.target);
  const { data, count, error } = await q.order("id", { ascending: false }).range(page * pageSize, (page + 1) * pageSize - 1);
  if (error) {
    console.error("[audit] list", error);
    throw new Error("Журналът не можа да се зареди.");
  }
  return { rows: (data as AuditRow[]) ?? [], total: count ?? 0 };
}

/** The id of the first row whose hash does not match, or null when the chain is intact. */
export async function verifyAudit(): Promise<number | null> {
  const db = await serverClient();
  if (!db) return demoAuditVerify();
  const { data, error } = await db.rpc("audit_verify");
  if (error) throw new Error("Проверката не успя.");
  return (data as number | null) ?? null;
}

/** id → "Name (email)" for the actor column and filter. */
export async function actorNames(): Promise<Map<string, string>> {
  const users = await listUsers();
  return new Map(users.map((u) => [u.id, u.full_name ? `${u.full_name} (${u.email})` : u.email]));
}
