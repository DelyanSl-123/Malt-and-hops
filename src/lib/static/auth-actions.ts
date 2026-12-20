// Browser-side stand-in for src/lib/actions/auth.ts, used only in the static GitHub Pages
// Imports use the @/ alias: this file is copied to another folder for the static build.
// demo (scripts/prepare-static-export.mjs swaps it in), where there is no server to run
// server actions. Same function names and return shapes, so the forms do not change.
//
// Sign-up, sign-in and password changes go straight to Supabase Auth with the public key;
// the profile row is created by the on_auth_user_created trigger and protected by RLS.
import { emailSchema, loginSchema, passwordSchema, profileSchema, registerSchema } from "@/lib/auth-schemas";
import { withBasePath } from "@/lib/base-path";
import type { FormState } from "@/lib/form-state";
import { fieldErrors, formDataToObject } from "@/lib/validation";
import { browserClient, currentBrowserUser, safeNext } from "@/lib/static/browser-client";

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

  const { data, error } = await db.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) {
    const message =
      error?.code === "email_not_confirmed"
        ? "Потвърди имейла си от линка, който ти изпратихме."
        : error?.status === 429
          ? "Твърде много опити. Изчакай малко и опитай пак."
          : "Грешен имейл или парола.";
    return { status: "error", message, values: keep };
  }
  // The admin panel needs the server build, so in the demo everyone lands on their profile.
  go(safeNext(parsed.data.next, "/account/"));
  return navigating();
}

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formDataToObject(fd, ["full_name", "phone", "email", "password", "adult"]);
  const parsed = registerSchema.safeParse(values);
  const { password: _pw, ...keep } = values;
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values: keep };
  const db = browserClient();
  if (!db) return { ...NOT_CONFIGURED, values: keep };

  const { data, error } = await db.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name, phone: parsed.data.phone },
      emailRedirectTo: linkTo("/account/"),
    },
  });
  if (error) {
    const message =
      error.code === "user_already_exists"
        ? "Вече има профил с този имейл. Влез или смени паролата."
        : error.code === "weak_password"
          ? "Паролата е твърде лесна. Избери по-сложна."
          : error.status === 429
            ? "Твърде много опити. Опитай по-късно."
            : "Регистрацията не успя. Опитай пак.";
    return { status: "error", message, values: keep };
  }
  // With e-mail confirmation on, Supabase returns a user without identities for an e-mail
  // that already has an account (so accounts cannot be enumerated): same answer either way.
  if (!data.session) {
    return { status: "success", message: "Изпратихме ти имейл. Натисни линка в него, за да активираш профила си." };
  }
  go("/account/");
  return navigating();
}

export async function signOut(): Promise<void> {
  const db = browserClient();
  if (db) await db.auth.signOut({ scope: "local" });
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
  const parsed = passwordSchema.safeParse(fd.get("password"));
  if (!parsed.success) return { status: "error", errors: { password: parsed.error.issues[0].message } };
  const { error } = await db.auth.updateUser({ password: parsed.data });
  if (error) {
    const same = error.code === "same_password";
    return { status: "error", message: same ? "Новата парола трябва да е различна от старата." : "Паролата не беше сменена. Опитай с друга." };
  }
  return { status: "success", message: "Паролата е сменена." };
}
