// Browser-side stand-in for src/lib/actions/auth.ts, used only in the static GitHub Pages
// Imports use the @/ alias: this file is copied to another folder for the static build.
// demo (scripts/prepare-static-export.mjs swaps it in), where there is no server to run
// server actions. Same function names and return shapes, so the forms do not change.
//
// Sign-up, sign-in and password changes go straight to Supabase Auth with the public key;
// the profile row is created by the on_auth_user_created trigger and protected by RLS.
import { emailSchema, loginSchema, profileSchema } from "@/lib/auth-schemas";
import { normalizePassword } from "@/lib/password-policy";
import { SIGN_UP_SENT, checkNewPassword, checkSignUp, signUpErrorMessage } from "@/lib/sign-up";
import { withBasePath } from "@/lib/base-path";
import type { FormState } from "@/lib/form-state";
import { fieldErrors, formDataToObject } from "@/lib/validation";
import { browserClient, currentBrowserUser, safeNext } from "@/lib/static/browser-client";
import { logEvent, passwordMatches, sessionStatus } from "@/lib/security/supabase-mfa";

const NOT_CONFIGURED: FormState = { status: "error", message: "Профилите не са включени в тази версия на сайта." };

/** Full page load, so every part of the page (header icon included) sees the new session. */
function go(path: string) {
  window.location.assign(withBasePath(path));
}

/** Absolute link for Supabase e-mails. It must be allowed under Authentication → URL Configuration. */
function linkTo(path: string) {
  return new URL(withBasePath(path), window.location.origin).href;
}

/** Never resolves: the page is navigating away and the form should keep showing "pending". */
const navigating = () => new Promise<FormState>(() => {});

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formDataToObject(fd, ["email", "password", "next"]);
  const parsed = loginSchema.safeParse(values);
  const keep = { email: values.email ?? "", next: values.next ?? "" };
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values: keep };
  const db = browserClient();
  if (!db) return { ...NOT_CONFIGURED, values: keep };

  const { data, error } = await db.auth.signInWithPassword({ email: parsed.data.email, password: normalizePassword(parsed.data.password) });
  if (error || !data.user) {
    const message =
      error?.code === "email_not_confirmed"
        ? "Потвърди имейла си от линка, който ти изпратихме."
        : error?.status === 429
          ? "Твърде много опити. Изчакай малко и опитай пак."
          : "Грешен имейл или парола.";
    return { status: "error", message, values: keep };
  }
  // A new sign-in starts the 30-minute / 8-hour clock for this session.
  await sessionStatus(db, true);
  const next = safeNext(parsed.data.next, "/account/");
  if (data.user.factors?.some((f) => f.factor_type === "totp" && f.status === "verified")) {
    await logEvent(db, "auth.2fa.pending");
    go(`/login/2fa/?next=${encodeURIComponent(next)}`);
    return navigating();
  }
  await logEvent(db, "auth.login.password_ok");
  // The admin panel needs the server build, so in the demo everyone lands on their profile.
  go(next);
  return navigating();
}

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  const check = await checkSignUp(fd);
  if (check.kind === "bot") return { status: "success", message: SIGN_UP_SENT };
  if (check.kind === "invalid") return check.state;
  const { data: input, captchaToken, keep } = check;
  const db = browserClient();
  if (!db) return { ...NOT_CONFIGURED, values: keep };

  const { data, error } = await db.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.full_name, phone: input.phone },
      emailRedirectTo: linkTo("/account/"),
      captchaToken,
    },
  });
  if (error) return { status: "error", message: signUpErrorMessage(error), values: keep };
  // With e-mail confirmation on, Supabase returns a user without identities for an e-mail
  // that already has an account (so accounts cannot be enumerated): same answer either way.
  if (!data.session) return { status: "success", message: SIGN_UP_SENT };
  go("/account/");
  return navigating();
}

export async function signOut(): Promise<void> {
  const db = browserClient();
  if (db) {
    await logEvent(db, "auth.logout");
    await db.rpc("session_end");
    await db.auth.signOut({ scope: "local" });
  }
  go("/");
}

export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await currentBrowserUser();
  if (!user) {
    go("/login/?next=/account/");
    return navigating();
  }
  const values = formDataToObject(fd, ["full_name", "phone"]);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values };
  const { error } = await browserClient()!.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) return { status: "error", message: "Не успяхме да запазим промените.", values };
  return { status: "success", message: "Запазено." };
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(fd.get("email"));
  if (!parsed.success) return { status: "error", errors: { email: "Въведи валиден имейл." } };
  const db = browserClient();
  if (db) await db.auth.resetPasswordForEmail(parsed.data, { redirectTo: linkTo("/account/password/") });
  // Same answer whether or not the e-mail exists, so accounts cannot be enumerated.
  return { status: "success", message: "Ако има профил с този имейл, ще получиш линк за нова парола." };
}

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const db = browserClient();
  const user = await currentBrowserUser();
  if (!db || !user) {
    go("/login/?next=/account/password/");
    return navigating();
  }
  const check = await checkNewPassword(fd, { email: user.email, name: user.full_name });
  if (!check.ok) return check.state;
  const fromResetLink = !(await needsCurrentPassword());
  if (!fromResetLink) {
    const current = String(fd.get("current_password") ?? "");
    if (!current || !(await passwordMatches(user.email, current))) {
      await logEvent(db, "auth.password.changed", "failure", { reason: "wrong current password" });
      return { status: "error", errors: { current_password: current ? "Текущата парола не е вярна." : "Въведи текущата си парола." } };
    }
  }
  const { error } = await db.auth.updateUser({ password: check.password });
  if (error) {
    const same = error.code === "same_password";
    return { status: "error", message: same ? "Новата парола трябва да е различна от старата." : "Паролата не беше сменена. Опитай с друга." };
  }
  // A new password ends every other session of this account.
  await db.auth.signOut({ scope: "others" });
  await logEvent(db, "auth.password.changed", "success", { reason: fromResetLink ? "reset link" : undefined });
  return { status: "success", message: "Паролата е сменена. Излязохме от профила ти на другите устройства." };
}

/** After a reset link (or a recovery code) the user cannot know the old password. */
export async function needsCurrentPassword(): Promise<boolean> {
  const db = browserClient();
  if (!db) return true;
  const { data } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  const methods = (data?.currentAuthenticationMethods ?? []).map((m) => (typeof m === "string" ? m : m.method));
  return !methods.some((m) => m === "recovery" || m === "otp");
}
