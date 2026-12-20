// Checks shared by the server action and the static demo's browser action for registration
// and new passwords, so both answer the same. Supabase Auth stays the final authority.
import { REGISTER_FIELDS, newPasswordSchema, registerSchema } from "./auth-schemas";
import type { FormState } from "./form-state";
import { PASSWORD_MESSAGES, isBreachedPassword, normalizePassword } from "./password-policy";
import { fieldErrors, formDataToObject } from "./validation";

/** Hidden field Cloudflare Turnstile adds to the form (only when a site key is configured). */
export const CAPTCHA_FIELD = "cf-turnstile-response";

export type SignUpData = { full_name: string; phone: string; email: string; password: string };

export type SignUpCheck =
  | { kind: "invalid"; state: FormState }
  | { kind: "bot" }
  | { kind: "ok"; data: SignUpData; captchaToken?: string; keep: Record<string, string> };

export async function checkSignUp(fd: FormData): Promise<SignUpCheck> {
  const values = formDataToObject(fd, [...REGISTER_FIELDS, "website", CAPTCHA_FIELD]);
  const { password: _pw, password_confirm: _pc, [CAPTCHA_FIELD]: captcha, website, ...keep } = values;
  // Honeypot: only bots fill the hidden field. Answer as if it worked and create nothing.
  if (website) return { kind: "bot" };
  const parsed = registerSchema.safeParse(values);
  if (!parsed.success) {
    return { kind: "invalid", state: { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values: keep } };
  }
  if ((await isBreachedPassword(parsed.data.password)) === true) {
    return { kind: "invalid", state: { status: "error", errors: { password: PASSWORD_MESSAGES.breached }, values: keep } };
  }
  const { full_name, phone, email, password } = parsed.data;
  return {
    kind: "ok",
    data: { full_name, phone, email, password: normalizePassword(password) },
    captchaToken: captcha || undefined,
    keep,
  };
}

/** New password (change or reset): same rules, typed twice, not found in breaches. */
export async function checkNewPassword(
  fd: FormData,
  context: { email?: string; name?: string },
): Promise<{ ok: false; state: FormState } | { ok: true; password: string }> {
  const parsed = newPasswordSchema(context).safeParse(formDataToObject(fd, ["password", "password_confirm"]));
  if (!parsed.success) return { ok: false, state: { status: "error", errors: fieldErrors(parsed.error) } };
  if ((await isBreachedPassword(parsed.data.password)) === true) {
    return { ok: false, state: { status: "error", errors: { password: PASSWORD_MESSAGES.breached } } };
  }
  return { ok: true, password: normalizePassword(parsed.data.password) };
}

/** Supabase Auth errors on sign-up, in Bulgarian. */
export function signUpErrorMessage(error: { code?: string; status?: number }): string {
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return "Вече има профил с този имейл. Влез или смени паролата.";
    case "weak_password":
      return "Паролата е твърде слаба. Избери по-дълга.";
    case "captcha_failed":
      return "Проверката срещу ботове не мина. Опитай пак.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Твърде много опити. Опитай по-късно.";
  }
  return error.status === 429 ? "Твърде много опити. Опитай по-късно." : "Регистрацията не успя. Опитай пак.";
}

export const SIGN_UP_SENT = "Изпратихме ти имейл. Натисни линка в него, за да активираш профила си.";
