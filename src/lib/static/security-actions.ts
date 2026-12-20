// Browser-side stand-in for src/lib/actions/security.ts, used only in the static GitHub Pages
// demo (scripts/prepare-static-export.mjs swaps it in). Same names and shapes.
// Imports use the @/ alias: this file is copied to another folder for the static build.
import { isStaffRole } from "@/lib/roles";
import { MAX_CODE_ATTEMPTS, codeError } from "@/lib/security/codes";
import type { SessionState } from "@/lib/security/session-rules";
import {
  confirmEnroll,
  disableMfa,
  logEvent,
  mfaState,
  passwordMatches,
  regenerateCodes,
  sessionStatus,
  startEnroll,
  verifySignInCode,
} from "@/lib/security/supabase-mfa";
import { browserClient, safeNext } from "@/lib/static/browser-client";

export type SecurityStatus =
  | { kind: "guest"; expired?: "idle" | "absolute" }
  | { kind: "user"; pending: boolean; email: string; role: string; mfaEnabled: boolean; mfaRequired: boolean; codesLeft: number };
export type EnrollStartResult = { ok: true; factorId: string; qr: string; secret: string; uri: string } | { ok: false; message: string };
export type CodesResult = { ok: true; codes: string[] } | { ok: false; message: string; field?: "code" | "password" };
export type CodeStepResult = { ok: true; next: string; notice?: string } | { ok: false; message: string; restart?: boolean };

const ATTEMPTS_KEY = "malt-2fa-attempts";

async function me() {
  const db = browserClient();
  if (!db) return null;
  const { data } = await db.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return { db, user, role: (profile?.role as string) ?? "client" };
}

export async function getSecurityStatus(): Promise<SecurityStatus> {
  const m = await me();
  if (!m) return { kind: "guest" };
  const st = await sessionStatus(m.db, false);
  if (st.state === "idle_expired" || st.state === "absolute_expired") {
    await m.db.auth.signOut({ scope: "local" });
    return { kind: "guest", expired: st.state === "idle_expired" ? "idle" : "absolute" };
  }
  const s = await mfaState(m.db);
  return {
    kind: "user",
    pending: !s.verified,
    email: m.user.email ?? "",
    role: m.role,
    mfaEnabled: s.enabled,
    mfaRequired: isStaffRole(m.role as never),
    codesLeft: s.codesLeft,
  };
}

export async function beginTwoFactorSetup(): Promise<EnrollStartResult> {
  const m = await me();
  if (!m) return { ok: false, message: "Влез отново." };
  try {
    return { ok: true, ...(await startEnroll(m.db, m.user.email ?? "")) };
  } catch {
    return { ok: false, message: "Не успяхме да започнем настройката. Опитай пак." };
  }
}

export async function confirmTwoFactorSetup(factorId: string, code: string): Promise<CodesResult> {
  const m = await me();
  if (!m) return { ok: false, message: "Влез отново." };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  const codes = await confirmEnroll(m.db, factorId, code);
  return codes ? { ok: true, codes } : { ok: false, message: "Кодът не е верен. Провери часа на телефона и опитай с новия код.", field: "code" };
}

export async function verifySecondFactor(code: string, next: string): Promise<CodeStepResult> {
  const m = await me();
  if (!m) return { ok: false, message: "Влез отново с паролата.", restart: true };
  const err = codeError(code, true);
  if (err) return { ok: false, message: err };
  const result = await verifySignInCode(m.db, code);
  if (result === "ok" || result === "no_factor") {
    sessionStorage.removeItem(ATTEMPTS_KEY);
    return { ok: true, next: safeNext(next, "/account/") };
  }
  if (result === "recovered") {
    sessionStorage.removeItem(ATTEMPTS_KEY);
    return { ok: true, next: "/account/security/?recovered=1" };
  }
  const attempts = Number(sessionStorage.getItem(ATTEMPTS_KEY) ?? 0) + 1;
  sessionStorage.setItem(ATTEMPTS_KEY, String(attempts));
  if (attempts >= MAX_CODE_ATTEMPTS) {
    sessionStorage.removeItem(ATTEMPTS_KEY);
    await logEvent(m.db, "auth.2fa.too_many", "blocked");
    await m.db.rpc("session_end");
    await m.db.auth.signOut({ scope: "local" });
    return { ok: false, message: "5 грешни кода. Влез отново с паролата.", restart: true };
  }
  return { ok: false, message: "Кодът не е верен. Опитай с новия код от приложението." };
}

export async function regenerateRecoveryCodes(password: string, code: string): Promise<CodesResult> {
  const m = await me();
  if (!m) return { ok: false, message: "Влез отново." };
  if (!(await passwordMatches(m.user.email ?? "", password))) return { ok: false, message: "Паролата не е вярна.", field: "password" };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  const codes = await regenerateCodes(m.db, code);
  return codes ? { ok: true, codes } : { ok: false, message: "Кодът не е верен.", field: "code" };
}

export async function disableTwoFactor(password: string, code: string): Promise<{ ok: boolean; message?: string; field?: "code" | "password" }> {
  const m = await me();
  if (!m) return { ok: false, message: "Влез отново." };
  if (isStaffRole(m.role as never)) return { ok: false, message: "За служители и админи двуфакторният вход е задължителен." };
  if (!(await passwordMatches(m.user.email ?? "", password))) return { ok: false, message: "Паролата не е вярна.", field: "password" };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  return (await disableMfa(m.db, code)) ? { ok: true } : { ok: false, message: "Кодът не е верен.", field: "code" };
}

/** New phone or a leaked key: password + current code, old key off, new setup started. */
export async function replaceTwoFactor(password: string, code: string): Promise<EnrollStartResult | { ok: false; message: string; field?: "code" | "password" }> {
  const m = await me();
  if (!m) return { ok: false, message: "Влез отново." };
  if (!(await passwordMatches(m.user.email ?? "", password))) return { ok: false, message: "Паролата не е вярна.", field: "password" };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  if (!(await disableMfa(m.db, code))) return { ok: false, message: "Кодът не е верен.", field: "code" };
  try {
    return { ok: true, ...(await startEnroll(m.db, m.user.email ?? "")) };
  } catch {
    return { ok: false, message: "Старият ключ е изключен. Опресни страницата и включи двуфакторния вход отново." };
  }
}

export async function sessionPing(touch: boolean): Promise<{ state: SessionState; remainingMs: number }> {
  const m = await me();
  if (!m) return { state: "none", remainingMs: 0 };
  const r = await sessionStatus(m.db, touch);
  if (r.state === "idle_expired" || r.state === "absolute_expired") await m.db.auth.signOut({ scope: "local" });
  return r;
}

export async function abandonSignIn(): Promise<void> {
  const db = browserClient();
  if (!db) return;
  await db.rpc("session_end");
  await db.auth.signOut({ scope: "local" });
}

export type MySecurityEvent = { at: string; action: string; result: "success" | "failure" | "blocked" };

export async function mySecurityEvents(): Promise<MySecurityEvent[]> {
  const m = await me();
  if (!m) return [];
  const { data } = await m.db
    .from("audit_log")
    .select("at, action, result")
    .eq("actor_id", m.user.id)
    .like("action", "auth.%")
    .order("at", { ascending: false })
    .limit(10);
  return (data ?? []) as MySecurityEvent[];
}
