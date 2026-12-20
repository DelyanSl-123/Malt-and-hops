import { describe, expect, it } from "vitest";
import { base32Encode, generateTotpSecret, totpAt, totpUri, verifyTotp } from "@/lib/security/totp";
import { SESSION, sessionRemainingMs, sessionState, shouldTouch } from "@/lib/security/session-rules";
import {
  codeError,
  formatSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  isTotpCode,
  looksLikeRecoveryCode,
  normalizeRecoveryCode,
} from "@/lib/security/codes";
import { aiBotGroups, matchAiBot } from "@/lib/security/ai-bots";
import { actionLabel, auditDiff, maskValue, redactForLog } from "@/lib/security/audit-format";

// RFC 6238 appendix B, SHA-1 key "12345678901234567890", 8 digits.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));
const RFC = [
  [59, "94287082"],
  [1111111109, "07081804"],
  [1111111111, "14050471"],
  [1234567890, "89005924"],
  [2000000000, "69279037"],
  [20000000000, "65353130"],
] as const;

describe("TOTP", () => {
  it.each(RFC)("matches the RFC 6238 vector at %i s", (t, code) => {
    expect(totpAt(RFC_SECRET, t * 1000, 8)).toBe(code);
  });

  it("accepts the current code and one step of drift either side, nothing further", () => {
    const secret = generateTotpSecret();
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30_000);
    expect(verifyTotp(secret, totpAt(secret, now), null, now)).toBe(step);
    expect(verifyTotp(secret, totpAt(secret, now - 30_000), null, now)).toBe(step - 1);
    expect(verifyTotp(secret, totpAt(secret, now + 30_000), null, now)).toBe(step + 1);
    expect(verifyTotp(secret, totpAt(secret, now - 60_000), null, now)).toBeNull();
    expect(verifyTotp(secret, totpAt(secret, now + 60_000), null, now)).toBeNull();
  });

  it("refuses a code that was already used (replay)", () => {
    const secret = generateTotpSecret();
    const now = 1_700_000_000_000;
    const used = verifyTotp(secret, totpAt(secret, now), null, now)!;
    expect(verifyTotp(secret, totpAt(secret, now), used, now)).toBeNull();
    expect(verifyTotp(secret, totpAt(secret, now + 30_000), used, now)).toBe(used + 1);
  });

  it("allows spaces in the typed code and rejects junk", () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const code = totpAt(secret, now);
    expect(verifyTotp(secret, `${code.slice(0, 3)} ${code.slice(3)}`, null, now)).not.toBeNull();
    expect(verifyTotp(secret, "12345", null, now)).toBeNull();
    expect(verifyTotp(secret, "abcdef", null, now)).toBeNull();
  });

  it("builds an otpauth link the apps understand", () => {
    const uri = totpUri("JBSWY3DPEHPK3PXP", "Малц & Хмел", "a@b.bg");
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    const u = new URL(uri);
    expect(u.searchParams.get("secret")).toBe("JBSWY3DPEHPK3PXP");
    expect(u.searchParams.get("issuer")).toBe("Малц & Хмел");
    expect(u.searchParams.get("period")).toBe("30");
  });
});

describe("session rules (30 min idle, 8 h absolute)", () => {
  const start = 1_700_000_000_000;
  it("is active at 29:59 without activity and expired at 30:00", () => {
    expect(sessionState({ createdAt: start, lastSeenAt: start }, start + 29 * 60_000 + 59_000)).toBe("active");
    expect(sessionState({ createdAt: start, lastSeenAt: start }, start + 30 * 60_000)).toBe("idle_expired");
  });
  it("ends 8 hours after sign-in even with constant activity", () => {
    const now = start + SESSION.absoluteMs;
    expect(sessionState({ createdAt: start, lastSeenAt: now - 1000 }, now)).toBe("absolute_expired");
    expect(sessionState({ createdAt: start, lastSeenAt: now - 1000 }, now - 1)).toBe("active");
  });
  it("touches at most once a minute", () => {
    expect(shouldTouch({ createdAt: start, lastSeenAt: start }, start + 59_999)).toBe(false);
    expect(shouldTouch({ createdAt: start, lastSeenAt: start }, start + 60_000)).toBe(true);
  });
  it("reports the time left to whichever limit comes first", () => {
    expect(sessionRemainingMs({ createdAt: start, lastSeenAt: start }, start)).toBe(SESSION.idleMs);
    const late = start + SESSION.absoluteMs - 5 * 60_000;
    expect(sessionRemainingMs({ createdAt: start, lastSeenAt: late }, late)).toBe(5 * 60_000);
    expect(sessionRemainingMs({ createdAt: start, lastSeenAt: start }, start + SESSION.idleMs + 1)).toBe(0);
  });
});

describe("codes", () => {
  it("makes 10 unique recovery codes without look-alike characters", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
  });
  it("hashes recovery codes the same way however they are typed", async () => {
    const h = await hashRecoveryCode("ABCDE-FGHJK");
    expect(await hashRecoveryCode("abcde fghjk")).toBe(h);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(normalizeRecoveryCode(" abcde-fghjk ")).toBe("ABCDEFGHJK");
  });
  it("tells a 6-digit code from a recovery code", () => {
    expect(isTotpCode("123 456")).toBe(true);
    expect(isTotpCode("12345")).toBe(false);
    expect(looksLikeRecoveryCode("ABCDE-FGHJK")).toBe(true);
    expect(looksLikeRecoveryCode("1234567890")).toBe(true);
    expect(codeError("", false)).toMatch(/6-цифрения/);
    expect(codeError("ABCDE-FGHJK", false)).toBe("Кодът е 6 цифри.");
    expect(codeError("ABCDE-FGHJK", true)).toBeNull();
    expect(codeError("123456", false)).toBeNull();
  });
  it("shows the setup key in groups of four", () => {
    expect(formatSecret("abcdefghijklmnop")).toBe("ABCD EFGH IJKL MNOP");
  });
});

describe("AI bots", () => {
  it("matches AI crawlers and chatbot fetchers by whole token", () => {
    expect(matchAiBot("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)")).toBe("GPTBot");
    expect(matchAiBot("Mozilla/5.0 (compatible; ChatGPT-User/1.0)")).toBe("ChatGPT-User");
    expect(matchAiBot("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")).toBe("ClaudeBot");
    expect(matchAiBot("Mozilla/5.0 (compatible; PerplexityBot/1.0)")).toBe("PerplexityBot");
  });
  it("leaves browsers, Google, Bing and link previews alone", () => {
    for (const ua of [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "facebookexternalhit/1.1",
      "Twitterbot/1.0",
      "LinkedInBot/1.0",
      "",
    ]) {
      expect(matchAiBot(ua), ua).toBeNull();
    }
  });
  it("Google-Extended is a robots.txt token only, never a user agent to block", () => {
    expect(matchAiBot("Google-Extended")).toBeNull();
  });
  it("blocks only the configured groups", () => {
    expect(aiBotGroups(undefined)).toEqual(["training"]);
    expect(aiBotGroups("training,search,userFetch")).toEqual(["training", "search", "userFetch"]);
    expect(aiBotGroups("training")).toEqual(["training"]);
    expect(aiBotGroups("none")).toEqual([]);
    expect(aiBotGroups("training, nonsense")).toEqual(["training"]);
    expect(matchAiBot("Mozilla/5.0 (compatible; ChatGPT-User/1.0)", aiBotGroups("training"))).toBeNull();
  });
});

describe("audit redaction", () => {
  it("never stores secrets and masks personal data", () => {
    expect(maskValue("password", "студена бира")).toBe("[redacted]");
    expect(maskValue("captcha_token", "x")).toBe("[redacted]");
    expect(maskValue("email", "delyan@example.bg")).toBe("d***@example.bg");
    expect(maskValue("phone", "+359 888 123 456")).toBe("***3456");
    expect(maskValue("full_name", "Иван Петров")).toBe("И***");
    expect(maskValue("price_note", "за 0.5 л")).toBe("за 0.5 л");
    expect(redactForLog({ guests: 4, status: "new" })).toEqual({ guests: 4, status: "new" });
  });
  it("keeps only changed fields with old and new values", () => {
    expect(auditDiff({ price_eur: 4.5, abv: 5, updated_at: "a" }, { price_eur: 4.8, abv: 5, updated_at: "b" })).toEqual({
      price_eur: { from: 4.5, to: 4.8 },
    });
    expect(auditDiff({ phone: "0888111222" }, { phone: "0888333444" })).toEqual({ phone: { from: "***1222", to: "***3444" } });
  });
  it("has a Bulgarian label for data changes", () => {
    expect(actionLabel("data.beers.updated")).toBe("Бира: променен");
    expect(actionLabel("auth.2fa.ok")).toBe("Вход: кодът е верен");
  });
});
