"use server";

// Two-factor sign-in, session limits and the code step: server actions for the account
// security page, the /login/2fa step and the session watcher. Supabase Auth MFA in
// production, src/lib/demo-security.ts in demo mode. The static Pages demo swaps in
// src/lib/static/security-actions.ts (same names and shapes).
import { cookies } from "next/headers";
import { DEMO_COOKIE, getSession, homeFor, safeNext } from "../auth";
import {
  demoAudit,
  demoAuditRows,
  demoCodesLeft,
  demoConfirmEnroll,
  demoDisableMfa,
  demoRegenerateCodes,
  demoStartEnroll,
  demoVerifySignInCode,
  endDemoSession,
  getDemoSession,
  touchDemoSession,
} from "../demo-security";
import { demoStore } from "../demo-store";
import { normalizePassword } from "../password-policy";
import { rateLimit, resetRateLimit } from "../rate-limit";
import { isStaffRole } from "../roles";
import { MAX_CODE_ATTEMPTS, codeError } from "../security/codes";
import type { SessionState } from "../security/session-rules";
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
} from "../security/supabase-mfa";
import { serverClient } from "../supabase/server";

export type SecurityStatus =
  | { kind: "guest"; expired?: "idle" | "absolute" }
  | {
      kind: "user";
      pending: boolean;
      email: string;
      role: string;
      mfaEnabled: boolean;
      /** Staff and admins must use two-factor sign-in. */
      mfaRequired: boolean;
      codesLeft: number;
    };

async function demoToken() {
  return (await cookies()).get(DEMO_COOKIE)?.value;
}

export async function getSecurityStatus(): Promise<SecurityStatus> {
  const s = await getSession();
  if (s.kind === "none") return { kind: "guest" };
  if (s.kind === "expired") return { kind: "guest", expired: s.reason };
  const db = await serverClient();
  const codesLeft = s.user.mfaEnabled ? (db ? (await mfaState(db)).codesLeft : demoCodesLeft(s.user.id)) : 0;
  return {
    kind: "user",
    pending: s.kind === "pending",
    email: s.user.email,
    role: s.user.role,
    mfaEnabled: s.user.mfaEnabled,
    mfaRequired: isStaffRole(s.user.role),
    codesLeft,
  };
}

export type EnrollStartResult = { ok: true; factorId: string; qr: string; secret: string; uri: string } | { ok: false; message: string };

export async function beginTwoFactorSetup(): Promise<EnrollStartResult> {
  const s = await getSession();
  if (s.kind !== "signed-in") return { ok: false, message: "Влез отново." };
  if (s.user.mfaEnabled) return { ok: false, message: "Двуфакторният вход вече е включен." };
  const db = await serverClient();
  try {
    const r = db ? await startEnroll(db, s.user.email) : demoStartEnroll(s.user.id);
    return { ok: true, ...r };
  } catch (e) {
    console.error("[2fa] enroll", e);
    return { ok: false, message: "Не успяхме да започнем настройката. Опитай пак." };
  }
}

export type CodesResult = { ok: true; codes: string[] } | { ok: false; message: string; field?: "code" | "password" };

export async function confirmTwoFactorSetup(factorId: string, code: string): Promise<CodesResult> {
  const s = await getSession();
  if (s.kind !== "signed-in") return { ok: false, message: "Влез отново." };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  if (!rateLimit(`2fa-setup:${s.user.id}`, 10, 15 * 60 * 1000)) return { ok: false, message: "Твърде много опити. Изчакай малко." };
  const db = await serverClient();
  const codes = db ? await confirmEnroll(db, factorId, code) : demoConfirmEnroll((await demoToken())!, s.user.id, code);
  if (!codes) return { ok: false, message: "Кодът не е верен. Провери часа на телефона и опитай с новия код.", field: "code" };
  return { ok: true, codes };
}

export type CodeStepResult = { ok: true; next: string; notice?: string } | { ok: false; message: string; restart?: boolean };

/** The code step after the password: 6-digit code or a recovery code. 5 wrong codes: start again. */
export async function verifySecondFactor(code: string, next: string): Promise<CodeStepResult> {
  const s = await getSession();
  if (s.kind !== "pending") {
    if (s.kind === "signed-in") return { ok: true, next: safeNext(next, homeFor(s.user)) };
    return { ok: false, message: "Влез отново с паролата.", restart: true };
  }
  const err = codeError(code, true);
  if (err) return { ok: false, message: err };
  const user = s.user;
  const db = await serverClient();

  const restart = async () => {
    resetRateLimit(`2fa:${user.id}`);
    if (db) {
      await logEvent(db, "auth.2fa.too_many", "blocked");
      await db.rpc("session_end");
      await db.auth.signOut({ scope: "local" });
    } else {
      demoAudit({ action: "auth.2fa.too_many", actorId: user.id, result: "blocked" });
      endDemoSession(await demoToken());
      (await cookies()).delete(DEMO_COOKIE);
    }
    return { ok: false as const, message: "5 грешни кода. Влез отново с паролата.", restart: true };
  };
  const result = db ? await verifySignInCode(db, code) : demoVerifySignInCode((await demoToken())!, code);
  if (result === "too_many") return restart();
  if (result === "wrong") {
    // Wrong codes 1-4 may try again; the 5th ends the half-finished sign-in.
    if (!rateLimit(`2fa:${user.id}`, MAX_CODE_ATTEMPTS - 1, 15 * 60 * 1000)) return restart();
    return { ok: false, message: "Кодът не е верен. Опитай с новия код от приложението." };
  }
  resetRateLimit(`2fa:${user.id}`);
  if (result === "recovered") {
    return {
      ok: true,
      next: "/account/security?recovered=1",
      notice: "Двуфакторният вход е изключен с код за възстановяване. Настрой го отново с новия телефон.",
    };
  }
  return { ok: true, next: safeNext(next, homeFor(user)) };
}

async function checkPassword(email: string, userId: string, password: string): Promise<boolean> {
  const db = await serverClient();
  if (db) return passwordMatches(email, password);
  return demoStore().users.find((u) => u.id === userId)?.password === normalizePassword(password);
}

/** New recovery codes: current password and a current code. */
export async function regenerateRecoveryCodes(password: string, code: string): Promise<CodesResult> {
  const s = await getSession();
  if (s.kind !== "signed-in" || !s.user.mfaEnabled) return { ok: false, message: "Влез отново." };
  if (!rateLimit(`2fa-manage:${s.user.id}`, 5, 15 * 60 * 1000)) return { ok: false, message: "Твърде много опити. Изчакай малко." };
  if (!(await checkPassword(s.user.email, s.user.id, password))) return { ok: false, message: "Паролата не е вярна.", field: "password" };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  const db = await serverClient();
  const codes = db ? await regenerateCodes(db, code) : demoRegenerateCodes(s.user.id, code);
  return codes ? { ok: true, codes } : { ok: false, message: "Кодът не е верен.", field: "code" };
}

/** Switches 2FA off (clients only: staff and admins must keep it). Password and a current code. */
export async function disableTwoFactor(password: string, code: string): Promise<{ ok: boolean; message?: string; field?: "code" | "password" }> {
  const s = await getSession();
  if (s.kind !== "signed-in" || !s.user.mfaEnabled) return { ok: false, message: "Влез отново." };
  if (isStaffRole(s.user.role)) return { ok: false, message: "За служители и админи двуфакторният вход е задължителен." };
  if (!rateLimit(`2fa-manage:${s.user.id}`, 5, 15 * 60 * 1000)) return { ok: false, message: "Твърде много опити. Изчакай малко." };
  if (!(await checkPassword(s.user.email, s.user.id, password))) return { ok: false, message: "Паролата не е вярна.", field: "password" };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  const db = await serverClient();
  const ok = db ? await disableMfa(db, code) : demoDisableMfa(s.user.id, code);
  return ok ? { ok: true } : { ok: false, message: "Кодът не е верен.", field: "code" };
}

/**
 * New phone or a leaked key: checks the password and a current code, switches the old key off
 * and starts a new setup at once. Allowed for staff and admins too (they keep 2FA: the new
 * key replaces the old one, and until it is confirmed the admin panel asks them to finish it).
 */
export async function replaceTwoFactor(password: string, code: string): Promise<EnrollStartResult | { ok: false; message: string; field?: "code" | "password" }> {
  const s = await getSession();
  if (s.kind !== "signed-in" || !s.user.mfaEnabled) return { ok: false, message: "Влез отново." };
  if (!rateLimit(`2fa-manage:${s.user.id}`, 5, 15 * 60 * 1000)) return { ok: false, message: "Твърде много опити. Изчакай малко." };
  if (!(await checkPassword(s.user.email, s.user.id, password))) return { ok: false, message: "Паролата не е вярна.", field: "password" };
  const err = codeError(code, false);
  if (err) return { ok: false, message: err, field: "code" };
  const db = await serverClient();
  const ok = db ? await disableMfa(db, code) : demoDisableMfa(s.user.id, code);
  if (!ok) return { ok: false, message: "Кодът не е верен.", field: "code" };
  try {
    const r = db ? await startEnroll(db, s.user.email) : demoStartEnroll(s.user.id);
    return { ok: true, ...r };
  } catch (e) {
    console.error("[2fa] re-enroll", e);
    return { ok: false, message: "Старият ключ е изключен. Опресни страницата и включи двуфакторния вход отново." };
  }
}

/** Session watcher: touch = real activity. Never counts as activity when touch is false. */
export async function sessionPing(touch: boolean): Promise<{ state: SessionState; remainingMs: number }> {
  const db = await serverClient();
  if (db) {
    const { data } = await db.auth.getUser();
    if (!data.user) return { state: "none", remainingMs: 0 };
    const r = await sessionStatus(db, touch);
    if (r.state === "idle_expired" || r.state === "absolute_expired") await db.auth.signOut({ scope: "local" });
    return r;
  }
  const token = await demoToken();
  if (!token) return { state: "none", remainingMs: 0 };
  const r = touchDemoSession(token, touch);
  if (r.state !== "active") (await cookies()).delete(DEMO_COOKIE);
  return r;
}

/** Back from the code step to the password: ends the half-finished sign-in. */
export async function abandonSignIn(): Promise<void> {
  const db = await serverClient();
  if (db) {
    await db.rpc("session_end");
    await db.auth.signOut({ scope: "local" });
    return;
  }
  const token = await demoToken();
  if (getDemoSession(token)) endDemoSession(token);
  (await cookies()).delete(DEMO_COOKIE);
}

export type MySecurityEvent = { at: string; action: string; result: "success" | "failure" | "blocked" };

/** The signed-in user's own last sign-in and security steps, for "My account → Security". */
export async function mySecurityEvents(): Promise<MySecurityEvent[]> {
  const s = await getSession();
  if (s.kind !== "signed-in") return [];
  const db = await serverClient();
  if (db) {
    const { data } = await db
      .from("audit_log")
      .select("at, action, result")
      .eq("actor_id", s.user.id)
      .like("action", "auth.%")
      .order("at", { ascending: false })
      .limit(10);
    return (data ?? []) as MySecurityEvent[];
  }
  return demoAuditRows()
    .filter((r) => r.actor_id === s.user.id && r.action.startsWith("auth."))
    .slice(-10)
    .reverse()
    .map(({ at, action, result }) => ({ at, action, result }));
}
