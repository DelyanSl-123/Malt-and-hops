// Two-factor sign-in with Supabase Auth MFA (TOTP), shared by the server actions
// (src/lib/actions/security.ts) and the static demo's browser actions
// (src/lib/static/security-actions.ts): both pass their own Supabase client.
// The database decides what a session may do (is_staff()/is_admin() need aal2).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";
import { normalizePassword } from "@/lib/password-policy";
import {
  MFA_ISSUER,
  generateRecoveryCodes,
  hashRecoveryCode,
  isTotpCode,
  looksLikeRecoveryCode,
  normalizeTotpCode,
} from "./codes";
import type { SessionState } from "./session-rules";

export type AuditResult = "success" | "failure" | "blocked";

/** Records a sign-in step in the audit log. Never breaks the user's request. */
export async function logEvent(
  db: SupabaseClient,
  action: string,
  result: AuditResult = "success",
  extra: { reason?: string; data?: Record<string, unknown>; ip?: string; userAgent?: string; requestId?: string } = {},
): Promise<void> {
  try {
    const { error } = await db.rpc("log_event", {
      action,
      result,
      reason: extra.reason ?? null,
      data: extra.data ?? {},
      request_id: extra.requestId ?? null,
      ip: extra.ip ?? null,
      user_agent: extra.userAgent ?? null,
    });
    if (error) console.error("[audit]", action, error.message);
  } catch (e) {
    console.error("[audit]", action, e);
  }
}

export type MfaState = {
  /** A verified authenticator app is set up. */
  enabled: boolean;
  /** This session passed the code (or the user has no second factor). */
  verified: boolean;
  factorId: string | null;
  codesLeft: number;
};

export async function mfaState(db: SupabaseClient): Promise<MfaState> {
  const [{ data: aal }, { data: factors }] = await Promise.all([
    db.auth.mfa.getAuthenticatorAssuranceLevel(),
    db.auth.mfa.listFactors(),
  ]);
  const factor = factors?.totp.find((f) => f.status === "verified") ?? null;
  let codesLeft = 0;
  if (factor) {
    const { data } = await db.rpc("recovery_codes_left");
    codesLeft = typeof data === "number" ? data : 0;
  }
  return {
    enabled: !!factor,
    verified: !factor || aal?.currentLevel === "aal2",
    factorId: factor?.id ?? null,
    codesLeft,
  };
}

export type EnrollStart = { factorId: string; qr: string; secret: string; uri: string };

/** Step 1 of setup: a new, not yet active factor. Earlier unfinished setups are removed. */
export async function startEnroll(db: SupabaseClient, account: string): Promise<EnrollStart> {
  const { data: factors } = await db.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await db.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await db.auth.mfa.enroll({
    factorType: "totp",
    issuer: MFA_ISSUER,
    friendlyName: `Приложение ${new Date().toISOString().slice(0, 19)}`,
  });
  if (error || !data) throw new Error(error?.message ?? "enroll failed");
  void account;
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri };
}

/** Saves 10 new recovery codes (hashes only) and returns them to show once. Needs aal2. */
async function newRecoveryCodes(db: SupabaseClient): Promise<string[]> {
  const codes = generateRecoveryCodes();
  const hashes = await Promise.all(codes.map(hashRecoveryCode));
  const { error } = await db.rpc("set_recovery_codes", { hashes });
  if (error) throw new Error(error.message);
  return codes;
}

/** Checks a 6-digit code against the factor; the session becomes aal2 on success. */
async function verifyTotp(db: SupabaseClient, factorId: string, code: string): Promise<boolean> {
  if (!isTotpCode(code)) return false;
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId, code: normalizeTotpCode(code) });
  return !error;
}

/** Step 2 of setup: the first code switches 2FA on; returns the recovery codes. */
export async function confirmEnroll(db: SupabaseClient, factorId: string, code: string): Promise<string[] | null> {
  if (!(await verifyTotp(db, factorId, code))) {
    await logEvent(db, "auth.2fa.enable", "failure", { reason: "wrong code" });
    return null;
  }
  const codes = await newRecoveryCodes(db);
  await logEvent(db, "auth.2fa.enable");
  return codes;
}

export type CodeStepResult = "ok" | "recovered" | "wrong" | "no_factor";

/**
 * The code step after the password: a 6-digit code (session becomes aal2) or a recovery code
 * (switches 2FA off so the user can sign in and set up the new phone).
 */
export async function verifySignInCode(db: SupabaseClient, code: string): Promise<CodeStepResult> {
  const state = await mfaState(db);
  if (!state.factorId) return "no_factor";
  if (looksLikeRecoveryCode(code)) {
    const { data } = await db.rpc("redeem_recovery_code", { code_hash: await hashRecoveryCode(code) });
    if (data === true) {
      await db.auth.refreshSession();
      return "recovered";
    }
    return "wrong";
  }
  const ok = await verifyTotp(db, state.factorId, code);
  await logEvent(db, ok ? "auth.2fa.ok" : "auth.2fa.wrong_code", ok ? "success" : "failure");
  return ok ? "ok" : "wrong";
}

/** New recovery codes; needs a current code (the password is checked by the caller). */
export async function regenerateCodes(db: SupabaseClient, code: string): Promise<string[] | null> {
  const state = await mfaState(db);
  if (!state.factorId || !(await verifyTotp(db, state.factorId, code))) {
    await logEvent(db, "auth.recovery_codes.regenerated", "failure", { reason: "wrong code" });
    return null;
  }
  const codes = await newRecoveryCodes(db);
  await logEvent(db, "auth.recovery_codes.regenerated");
  return codes;
}

/** Switches 2FA off; needs a current code (the password is checked by the caller). */
export async function disableMfa(db: SupabaseClient, code: string): Promise<boolean> {
  const state = await mfaState(db);
  if (!state.factorId || !(await verifyTotp(db, state.factorId, code))) {
    await logEvent(db, "auth.2fa.disable", "failure", { reason: "wrong code" });
    return false;
  }
  const { error } = await db.auth.mfa.unenroll({ factorId: state.factorId });
  if (error) return false;
  await logEvent(db, "auth.2fa.disable");
  await db.auth.refreshSession();
  return true;
}

/** Session limits, enforced in the database. touch = real activity. */
export async function sessionStatus(db: SupabaseClient, touch: boolean): Promise<{ state: SessionState; remainingMs: number }> {
  const { data, error } = await db.rpc("session_status", { touch });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) return { state: "none", remainingMs: 0 };
  return { state: row.state as SessionState, remainingMs: Number(row.remaining_ms) || 0 };
}

/**
 * Checks the current password without touching the visitor's own session: a separate,
 * throwaway client signs in and straight out again (only that new session is ended).
 */
export async function passwordMatches(email: string, password: string): Promise<boolean> {
  if (!email || !password) return false;
  const temp = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await temp.auth.signInWithPassword({ email, password: normalizePassword(password) });
  if (error || !data.session) return false;
  await temp.auth.signOut({ scope: "local" });
  return true;
}
