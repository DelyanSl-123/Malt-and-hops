// Pieces of two-factor sign-in that run anywhere (server, browser, tests).

export const MFA_ISSUER = "Малц & Хмел";
export const RECOVERY_CODE_COUNT = 10;
/** Wrong codes allowed on the sign-in code step before the visitor starts again from the password. */
export const MAX_CODE_ATTEMPTS = 5;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I

/** "123 456", "123-456" or a pasted "123456 " become "123456". */
export function normalizeTotpCode(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

export function isTotpCode(raw: string): boolean {
  return /^\d{6}$/.test(normalizeTotpCode(raw));
}

/** Recovery codes look like "ABCDE-FGHJK"; typed in any case, with or without the dash. */
export function normalizeRecoveryCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function looksLikeRecoveryCode(raw: string): boolean {
  return normalizeRecoveryCode(raw).length === 10 && !isTotpCode(raw);
}

/** Error text for the code field, or null. */
export function codeError(raw: string, allowRecovery: boolean): string | null {
  const v = raw.trim();
  if (!v) return "Въведи 6-цифрения код от приложението.";
  if (isTotpCode(v)) return null;
  if (allowRecovery && looksLikeRecoveryCode(v)) return null;
  return allowRecovery ? "Кодът е 6 цифри (или код за възстановяване, напр. ABCDE-FGHJK)." : "Кодът е 6 цифри.";
}

/** 10 random codes of 10 characters (~50 bits each). Shown once; only hashes are stored. */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(10));
    const raw = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function hashRecoveryCode(code: string): Promise<string> {
  return sha256Hex(normalizeRecoveryCode(code));
}

/** The setup key in groups of four, easier to type by hand: "ABCD EFGH IJKL …". */
export function formatSecret(secret: string): string {
  return secret.replace(/\s/g, "").toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");
}

/** A safe <img src> for Supabase's QR code (an SVG data URL whose SVG is not URL-encoded). */
export function qrImageSrc(qr: string): string {
  const svg = qr.startsWith("<svg")
    ? qr
    : /^data:image\/svg\+xml;(?:utf-8|charset=utf-8),/i.test(qr)
      ? qr.slice(qr.indexOf(",") + 1)
      : "";
  if (!svg.startsWith("<svg")) return "";
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
