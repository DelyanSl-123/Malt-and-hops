// Password rules (NIST SP 800-63B, as in the web-auth-security checklist): length over
// complexity. 12 to 128 characters, any letters (Cyrillic, spaces and emoji are fine),
// no "must contain a symbol" rules; common, repetitive and personal passwords are refused,
// and so are passwords known from data breaches (Have I Been Pwned, k-anonymity).
// Used on the server, in the static demo and for the live hints in the forms.

export const PASSWORD_MIN = 12;
/** Long passphrases are fine; the cap only stops hashing-cost abuse. */
export const PASSWORD_MAX = 128;

/** Words tied to the site: a password built on them is easy to guess. */
export const SITE_WORDS = ["малц", "хмел", "maltsihmel", "malt-and-hops", "maltandhops"];

/** Small built-in blocklist; the breach check covers the rest. */
const COMMON = new Set([
  "password",
  "password1",
  "password123",
  "123456789012",
  "1234567890123",
  "qwertyuiop12",
  "qwerty123456",
  "iloveyou1234",
  "admin1234567",
  "welcome12345",
  "letmein12345",
  "111111111111",
  "abc123456789",
  "parola123456",
  "парола123456",
  "йцукенгшщзхъ",
  "qwertyuiopasd",
]);

export type PasswordProblem = "empty" | "too_short" | "too_long" | "common" | "contains_identity" | "repetitive" | "breached";

export const PASSWORD_MESSAGES: Record<PasswordProblem, string> = {
  empty: "Въведи парола.",
  too_short: `Паролата трябва да е поне ${PASSWORD_MIN} знака.`,
  too_long: `Паролата трябва да е до ${PASSWORD_MAX} знака.`,
  common: "Тази парола е твърде често срещана. Избери друга.",
  contains_identity: "Паролата не трябва да съдържа имейла ти или името на бара.",
  repetitive: "Паролата е твърде еднообразна. Използвай различни знаци.",
  breached: "Тази парола е изтекла при пробив в друг сайт. Избери друга.",
};

/** The same password typed with full-width or composed characters signs in the same way. */
export function normalizePassword(pw: string): string {
  return pw.normalize("NFKC");
}

/** Length in characters (code points), so "щ" and an emoji count as one. */
export function passwordLength(pw: string): number {
  return [...normalizePassword(pw)].length;
}

/** Synchronous checks, in order of importance (the first one is the message to show). */
export function checkPasswordPolicy(raw: string, context: { email?: string; name?: string } = {}): PasswordProblem[] {
  if (!raw) return ["empty"];
  const pw = normalizePassword(raw);
  const problems: PasswordProblem[] = [];
  const length = [...pw].length;
  if (length < PASSWORD_MIN) problems.push("too_short");
  if (length > PASSWORD_MAX) problems.push("too_long");
  const lower = pw.toLowerCase();
  if (COMMON.has(lower)) problems.push("common");
  const identity = [context.email?.split("@")[0], ...(context.name?.split(/\s+/) ?? []), ...SITE_WORDS]
    .map((w) => w?.trim().toLowerCase())
    .filter((w): w is string => !!w && [...w].length >= 4);
  if (identity.some((w) => lower.includes(w))) problems.push("contains_identity");
  if (new Set([...pw]).size <= 3) problems.push("repetitive");
  return problems;
}

/** Live hints under the field: what is already fine. */
export function passwordHints(raw: string, context: { email?: string; name?: string } = {}) {
  const problems = new Set(checkPasswordPolicy(raw, context));
  const len = raw ? passwordLength(raw) : 0;
  return [
    { id: "length", label: `Поне ${PASSWORD_MIN} знака (сега: ${len})`, ok: len >= PASSWORD_MIN && len <= PASSWORD_MAX },
    { id: "identity", label: "Без имейла ти и името на бара", ok: !!raw && !problems.has("contains_identity") },
    {
      id: "simple",
      label: "Не е често срещана или еднообразна",
      ok: !!raw && !problems.has("common") && !problems.has("repetitive"),
    },
  ];
}

async function sha1Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/**
 * true = found in breaches, false = not found, null = could not check. Only the first
 * 5 hex characters of the SHA-1 leave the device. Fails open (null): an outage of the
 * service must not block sign-up.
 */
export async function isBreachedPassword(raw: string, fetchImpl: typeof fetch = fetch): Promise<boolean | null> {
  try {
    const hash = await sha1Hex(normalizePassword(raw));
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const res = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const body = await res.text();
    return body.split("\n").some((line) => {
      const [hashSuffix, count] = line.trim().split(":");
      return hashSuffix === suffix && Number(count) > 0; // padding rows have count 0
    });
  } catch {
    return null;
  }
}
