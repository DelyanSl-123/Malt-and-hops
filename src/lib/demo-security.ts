import "server-only";
// Demo mode (no Supabase): server-side sessions, two-factor sign-in and the audit log kept in
// memory, with the same rules the database enforces in production
// (supabase/migrations/20261220400000_security.sql).
import { createHash, randomBytes } from "node:crypto";
import { demoStore, type DemoUser } from "./demo-store";
import { auditDiff, redactForLog, type AuditValue } from "./security/audit-format";
import { MFA_ISSUER, generateRecoveryCodes, isTotpCode, looksLikeRecoveryCode, normalizeRecoveryCode } from "./security/codes";
import { SESSION, sessionRemainingMs, sessionState, shouldTouch, type SessionState } from "./security/session-rules";
import { generateTotpSecret, totpUri, verifyTotp } from "./security/totp";

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

// --- Audit log -----------------------------------------------------------------

export type DemoAuditRow = {
  id: number;
  at: string;
  actor_type: "user" | "guest" | "system";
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
  prev_hash: string;
  hash: string;
};

type AuditStore = { audit: DemoAuditRow[]; sessions: Map<string, DemoSession> };
const g = globalThis as typeof globalThis & { __maltDemoSecurity?: AuditStore };
function sec(): AuditStore {
  g.__maltDemoSecurity ??= { audit: [], sessions: new Map() };
  return g.__maltDemoSecurity;
}

function rowText(r: Omit<DemoAuditRow, "id" | "prev_hash" | "hash">): string {
  return [r.at, r.actor_type, r.actor_id ?? "", r.action, r.target_type ?? "", r.target_id ?? "", r.result, r.reason ?? "", JSON.stringify(r.data)].join("|");
}

export function chainHash(prev: string, r: Omit<DemoAuditRow, "id" | "prev_hash" | "hash">): string {
  return sha256(`${prev}|${rowText(r)}`);
}

export type AuditInput = {
  action: string;
  result?: DemoAuditRow["result"];
  actorId?: string | null;
  sessionRef?: string | null;
  targetType?: string;
  targetId?: string;
  reason?: string;
  data?: Record<string, unknown>;
  /** Already redacted (from auditDiff). */
  diff?: Record<string, AuditValue>;
  ip?: string | null;
  userAgent?: string | null;
};

export function demoAudit(e: AuditInput): void {
  const log = sec().audit;
  const prev = log.at(-1)?.hash ?? "genesis";
  const row = {
    at: new Date().toISOString(),
    actor_type: (e.actorId ? "user" : e.action.startsWith("system.") ? "system" : "guest") as DemoAuditRow["actor_type"],
    actor_id: e.actorId ?? null,
    session_ref: e.sessionRef ?? null,
    ip: e.ip?.slice(0, 64) ?? null,
    user_agent: e.userAgent?.slice(0, 200) ?? null,
    action: e.action,
    target_type: e.targetType ?? null,
    target_id: e.targetId ?? null,
    result: e.result ?? "success",
    reason: e.reason ?? null,
    data: e.diff ?? redactForLog(e.data ?? {}),
  };
  log.push({ ...row, id: log.length + 1, prev_hash: prev, hash: chainHash(prev, row) });
}

/** Data change in demo mode: created / updated (changed fields) / deleted. */
export function demoAuditChange(
  actorId: string | null,
  table: string,
  id: string,
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): void {
  const op = !before ? "created" : !after ? "deleted" : "updated";
  const diff = before && after ? auditDiff(before, after) : redactForLog((after ?? before)!);
  if (op === "updated" && Object.keys(diff).length === 0) return;
  demoAudit({ action: `data.${table}.${op}`, actorId, targetType: table, targetId: id, diff });
}

export function demoAuditRows(): DemoAuditRow[] {
  return sec().audit;
}

/** First row whose hash does not match, or null when the log is intact. */
export function demoAuditVerify(): number | null {
  let prev = "genesis";
  for (const r of sec().audit) {
    const { id: _i, prev_hash, hash, ...rest } = r;
    if (prev_hash !== prev || hash !== chainHash(prev_hash, rest)) return r.id;
    prev = hash;
  }
  return null;
}

// --- Sessions ------------------------------------------------------------------

export type DemoSession = { userId: string; createdAt: number; lastSeenAt: number; aal: 1 | 2; codeAttempts: number };

/** New session: returns the cookie value (only its hash is kept on the server). */
export function createDemoSession(userId: string, now = Date.now()): string {
  const token = randomBytes(32).toString("base64url");
  sec().sessions.set(sha256(token), { userId, createdAt: now, lastSeenAt: now, aal: 1, codeAttempts: 0 });
  // Cleanup of expired rows on each sign-in.
  for (const [k, s] of sec().sessions) if (sessionState(s, now) !== "active") sec().sessions.delete(k);
  return token;
}

export function sessionRef(token: string): string {
  return sha256(token).slice(0, 12);
}

export function getDemoSession(token: string | undefined): { session: DemoSession; state: SessionState } | null {
  if (!token) return null;
  const s = sec().sessions.get(sha256(token));
  if (!s) return null;
  const state = sessionState(s);
  if (state !== "active") {
    sec().sessions.delete(sha256(token));
    demoAudit({ action: "auth.session.expired", actorId: s.userId, reason: state === "idle_expired" ? "idle" : "absolute" });
  }
  return { session: s, state };
}

/** Activity: extends the session at most once a minute. Returns the remaining time. */
export function touchDemoSession(token: string, touch: boolean, now = Date.now()): { state: SessionState; remainingMs: number } {
  const found = getDemoSession(token);
  if (!found) return { state: "none", remainingMs: 0 };
  if (found.state !== "active") return { state: found.state, remainingMs: 0 };
  if (touch && shouldTouch(found.session, now)) found.session.lastSeenAt = now;
  return { state: "active", remainingMs: sessionRemainingMs(found.session, now) };
}

export function endDemoSession(token: string | undefined): void {
  if (token) sec().sessions.delete(sha256(token));
}

/** Password change / role change: end all of the user's other sessions. */
export function endOtherDemoSessions(userId: string, keepToken?: string): void {
  const keep = keepToken ? sha256(keepToken) : null;
  for (const [k, s] of sec().sessions) if (s.userId === userId && k !== keep) sec().sessions.delete(k);
}

/** Fixed demo timings for tests: SESSION is exported for the browser warning too. */
export { SESSION };

// --- Two-factor sign-in --------------------------------------------------------

function user(id: string): DemoUser | undefined {
  return demoStore().users.find((u) => u.id === id);
}

export function demoMfaEnabled(userId: string): boolean {
  return !!user(userId)?.totp_secret;
}

export function demoCodesLeft(userId: string): number {
  return user(userId)?.recovery?.filter((c) => !c.used).length ?? 0;
}

export function demoStartEnroll(userId: string): { factorId: string; secret: string; uri: string; qr: string } {
  const u = user(userId);
  if (!u) throw new Error("no user");
  u.totp_pending = generateTotpSecret();
  return { factorId: "demo", secret: u.totp_pending, uri: totpUri(u.totp_pending, MFA_ISSUER, u.email), qr: "" };
}

function newCodes(u: DemoUser): string[] {
  const codes = generateRecoveryCodes();
  u.recovery = codes.map((c) => ({ hash: sha256(normalizeRecoveryCode(c)), used: false }));
  return codes;
}

export function demoConfirmEnroll(token: string, userId: string, code: string): string[] | null {
  const u = user(userId);
  if (!u?.totp_pending) return null;
  const step = verifyTotp(u.totp_pending, code, null);
  if (step === null) {
    demoAudit({ action: "auth.2fa.enable", actorId: userId, result: "failure", reason: "wrong code" });
    return null;
  }
  u.totp_secret = u.totp_pending;
  u.totp_pending = null;
  u.totp_last_step = step;
  const s = getDemoSession(token);
  if (s) s.session.aal = 2;
  demoAudit({ action: "auth.2fa.enable", actorId: userId });
  return newCodes(u);
}

function checkTotp(u: DemoUser, code: string): boolean {
  if (!u.totp_secret || !isTotpCode(code)) return false;
  const step = verifyTotp(u.totp_secret, code, u.totp_last_step ?? null);
  if (step === null) return false;
  u.totp_last_step = step;
  return true;
}

export type DemoCodeResult = "ok" | "recovered" | "wrong" | "too_many" | "no_factor";

export function demoVerifySignInCode(token: string, code: string): DemoCodeResult {
  const found = getDemoSession(token);
  if (!found || found.state !== "active") return "too_many";
  const u = user(found.session.userId);
  if (!u?.totp_secret) return "no_factor";
  if (looksLikeRecoveryCode(code)) {
    const hit = u.recovery?.find((c) => !c.used && c.hash === sha256(normalizeRecoveryCode(code)));
    if (hit) {
      hit.used = true;
      u.totp_secret = null;
      u.totp_last_step = null;
      demoAudit({ action: "auth.recovery_code.used", actorId: u.id, reason: "2fa reset, set up again" });
      return "recovered";
    }
    demoAudit({ action: "auth.recovery_code.wrong", actorId: u.id, result: "failure" });
  } else if (checkTotp(u, code)) {
    found.session.aal = 2;
    found.session.codeAttempts = 0;
    demoAudit({ action: "auth.2fa.ok", actorId: u.id, sessionRef: sessionRef(token) });
    return "ok";
  } else {
    demoAudit({ action: "auth.2fa.wrong_code", actorId: u.id, result: "failure" });
  }
  found.session.codeAttempts += 1;
  return "wrong";
}

export function demoRegenerateCodes(userId: string, code: string): string[] | null {
  const u = user(userId);
  if (!u || !checkTotp(u, code)) {
    demoAudit({ action: "auth.recovery_codes.regenerated", actorId: userId, result: "failure", reason: "wrong code" });
    return null;
  }
  demoAudit({ action: "auth.recovery_codes.regenerated", actorId: userId });
  return newCodes(u);
}

export function demoDisableMfa(userId: string, code: string): boolean {
  const u = user(userId);
  if (!u || !checkTotp(u, code)) {
    demoAudit({ action: "auth.2fa.disable", actorId: userId, result: "failure", reason: "wrong code" });
    return false;
  }
  u.totp_secret = null;
  u.totp_last_step = null;
  u.recovery = [];
  demoAudit({ action: "auth.2fa.disable", actorId: userId });
  return true;
}
