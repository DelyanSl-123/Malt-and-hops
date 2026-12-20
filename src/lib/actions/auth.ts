"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { emailSchema, loginSchema, profileSchema } from "../auth-schemas";
import { normalizePassword } from "../password-policy";
import { SIGN_UP_SENT, checkNewPassword, checkSignUp, signUpErrorMessage } from "../sign-up";
import { DEMO_COOKIE, getCurrentUser, homeFor, safeNext } from "../auth";
import { demoId, demoStore } from "../demo-store";
import {
  createDemoSession,
  demoAudit,
  demoMfaEnabled,
  endDemoSession,
  endOtherDemoSessions,
  getDemoSession,
  sessionRef,
} from "../demo-security";
import { requestMeta } from "../request-meta";
import type { Role } from "../roles";
import { logEvent, passwordMatches, sessionStatus, type AuditResult } from "../security/supabase-mfa";
import type { FormState } from "../form-state";
import { rateLimit } from "../rate-limit";
import { serverClient } from "../supabase/server";
import { siteUrl } from "../site";
import { fieldErrors, formDataToObject } from "../validation";

const email = emailSchema;

const COOKIE_OPTS = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

/** Demo mode: a new server-side session (new id on every sign-in, against session fixation). */
async function startDemoSession(userId: string) {
  const c = await cookies();
  endDemoSession(c.get(DEMO_COOKIE)?.value);
  const token = createDemoSession(userId);
  // No Max-Age: the server decides when the session ends (30 min idle / 8 h).
  c.set(DEMO_COOKIE, token, COOKIE_OPTS);
  demoAudit({ action: "auth.session.created", actorId: userId, sessionRef: sessionRef(token) });
  return token;
}

/** Where to go after the password: the code step, setting up 2FA (staff), or the page. */
function afterPassword(user: { role: string; mfaEnabled: boolean }, next: string): never {
  if (user.mfaEnabled) redirect(`/login/2fa?next=${encodeURIComponent(next)}`);
  redirect(safeNext(next, "") || homeFor({ role: user.role as Role, mfaEnabled: false }));
}

const TOO_MANY = "Твърде много опити. Изчакай 15 минути и опитай пак.";

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formDataToObject(fd, ["email", "password", "next"]);
  const parsed = loginSchema.safeParse(values);
  const keep = { email: values.email ?? "", next: values.next ?? "" };
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values: keep };
  const meta = await requestMeta();
  const db = await serverClient();
  const log = (action: string, result: AuditResult, extra: { actorId?: string; reason?: string } = {}) =>
    db
      ? logEvent(db, action, result, { ...meta, reason: extra.reason, data: { email: parsed.data.email } })
      : demoAudit({ action, result, actorId: extra.actorId, reason: extra.reason, data: { email: parsed.data.email }, ip: meta.ip, userAgent: meta.userAgent });

  // Per account and per IP; temporary only, so nobody can lock a real user out for long.
  if (!rateLimit(`login:${parsed.data.email}`, 8, 15 * 60 * 1000) || !rateLimit(`login-ip:${meta.ip}`, 20, 15 * 60 * 1000)) {
    await log("security.rate_limited", "blocked", { reason: "login" });
    return { status: "error", message: TOO_MANY, values: keep };
  }

  if (db) {
    const { data, error } = await db.auth.signInWithPassword({ email: parsed.data.email, password: normalizePassword(parsed.data.password) });
    if (error || !data.user) {
      await log("auth.login.wrong_password", "failure", { reason: error?.code });
      const unconfirmed = error?.code === "email_not_confirmed";
      return {
        status: "error",
        message: unconfirmed ? "Потвърди имейла си от линка, който ти изпратихме." : error?.status === 429 ? TOO_MANY : "Грешен имейл или парола.",
        values: keep,
      };
    }
    const [{ data: profile }] = await Promise.all([
      db.from("profiles").select("role").eq("id", data.user.id).maybeSingle(),
      sessionStatus(db, true),
    ]);
    const mfaEnabled = (data.user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified");
    await logEvent(db, mfaEnabled ? "auth.2fa.pending" : "auth.login.password_ok", "success", meta);
    afterPassword({ role: profile?.role ?? "client", mfaEnabled }, parsed.data.next ?? "");
  }

  const u = demoStore().users.find((x) => x.email === parsed.data.email && x.password === normalizePassword(parsed.data.password));
  if (!u) {
    await log("auth.login.wrong_password", "failure");
    return { status: "error", message: "Грешен имейл или парола.", values: keep };
  }
  await startDemoSession(u.id);
  const mfaEnabled = demoMfaEnabled(u.id);
  await log(mfaEnabled ? "auth.2fa.pending" : "auth.login.password_ok", "success", { actorId: u.id });
  afterPassword({ role: u.role, mfaEnabled }, parsed.data.next ?? "");
}

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  const check = await checkSignUp(fd);
  if (check.kind === "bot") return { status: "success", message: SIGN_UP_SENT };
  if (check.kind === "invalid") return check.state;
  const { data: input, captchaToken, keep } = check;
  if (!rateLimit(`signup:${input.email}`, 3, 60 * 60 * 1000)) {
    return { status: "error", message: "Твърде много опити. Опитай по-късно.", values: keep };
  }

  const db = await serverClient();
  if (db) {
    const { data, error } = await db.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { full_name: input.full_name, phone: input.phone },
        emailRedirectTo: `${siteUrl}/auth/callback?next=/account`,
        captchaToken,
      },
    });
    if (error) return { status: "error", message: signUpErrorMessage(error), values: keep };
    await logEvent(db, "auth.signup", "success", { data: { email: input.email } });
    if (!data.session) return { status: "success", message: SIGN_UP_SENT };
    redirect("/account");
  }

  const store = demoStore();
  if (store.users.some((u) => u.email === input.email)) {
    return { status: "error", message: "Вече има профил с този имейл. Влез или смени паролата.", values: keep };
  }
  const id = demoId("u");
  store.users.push({
    id,
    email: input.email,
    password: input.password,
    full_name: input.full_name,
    phone: input.phone,
    role: "client",
    created_at: new Date().toISOString(),
  });
  await startDemoSession(id);
  demoAudit({ action: "auth.signup", actorId: id, data: { email: input.email } });
  redirect("/account");
}

export async function signOut(): Promise<void> {
  const db = await serverClient();
  if (db) {
    await logEvent(db, "auth.logout");
    await db.rpc("session_end");
    await db.auth.signOut({ scope: "local" });
  } else {
    const c = await cookies();
    const token = c.get(DEMO_COOKIE)?.value;
    const found = getDemoSession(token);
    if (found) demoAudit({ action: "auth.logout", actorId: found.session.userId });
    endDemoSession(token);
    c.delete(DEMO_COOKIE);
  }
  redirect("/");
}

export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const values = formDataToObject(fd, ["full_name", "phone"]);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values };

  const db = await serverClient();
  if (db) {
    const { error } = await db.from("profiles").update(parsed.data).eq("id", user.id);
    if (error) return { status: "error", message: "Не успяхме да запазим промените.", values };
  } else {
    const u = demoStore().users.find((x) => x.id === user.id);
    if (u) Object.assign(u, parsed.data);
  }
  return { status: "success", message: "Запазено." };
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = email.safeParse(fd.get("email"));
  if (!parsed.success) return { status: "error", errors: { email: "Въведи валиден имейл." } };
  const db = await serverClient();
  if (db && rateLimit(`reset:${parsed.data}`, 3, 60 * 60 * 1000)) {
    await db.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${siteUrl}/auth/callback?next=/account/password` });
    await logEvent(db, "auth.password.reset_requested", "success", { data: { email: parsed.data } });
  }
  // Same answer whether or not the e-mail exists, so accounts cannot be enumerated.
  return { status: "success", message: "Ако има профил с този имейл, ще получиш линк за нова парола." };
}

/**
 * New password. Needs the current password, except right after a "forgot password" link
 * (that session proves access to the e-mail). Ends the user's other sessions.
 */
export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/password");
  const current = String(fd.get("current_password") ?? "");
  const db = await serverClient();
  const fromResetLink = !(await needsCurrentPassword());
  if (!fromResetLink) {
    const ok = db ? await passwordMatches(user.email, current) : demoStore().users.find((x) => x.id === user.id)?.password === normalizePassword(current);
    if (!ok) {
      if (db) await logEvent(db, "auth.password.changed", "failure", { reason: "wrong current password" });
      else demoAudit({ action: "auth.password.changed", actorId: user.id, result: "failure", reason: "wrong current password" });
      return { status: "error", errors: { current_password: current ? "Текущата парола не е вярна." : "Въведи текущата си парола." } };
    }
  }
  const check = await checkNewPassword(fd, { email: user.email, name: user.full_name });
  if (!check.ok) return check.state;
  if (db) {
    const { error } = await db.auth.updateUser({ password: check.password });
    if (error) {
      const same = error.code === "same_password";
      return { status: "error", message: same ? "Новата парола трябва да е различна от старата." : "Паролата не беше сменена. Опитай с друга." };
    }
    await db.auth.signOut({ scope: "others" });
    await logEvent(db, "auth.password.changed", "success", { reason: fromResetLink ? "reset link" : undefined });
  } else {
    const u = demoStore().users.find((x) => x.id === user.id);
    if (u) u.password = check.password;
    const c = await cookies();
    endOtherDemoSessions(user.id, c.get(DEMO_COOKIE)?.value);
    demoAudit({ action: "auth.password.changed", actorId: user.id });
  }
  return { status: "success", message: "Паролата е сменена. Излязохме от профила ти на другите устройства." };
}

/** For the password page: is the current password needed (not after a reset link)? */
export async function needsCurrentPassword(): Promise<boolean> {
  const db = await serverClient();
  if (!db) return true;
  const { data } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  const methods = (data?.currentAuthenticationMethods ?? []).map((m) => (typeof m === "string" ? m : m.method));
  return !methods.some((m) => m === "recovery" || m === "otp");
}
