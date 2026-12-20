import { describe, expect, it, vi } from "vitest";
import { PASSWORD_MAX, PASSWORD_MIN, checkPasswordPolicy, isBreachedPassword, normalizePassword } from "@/lib/password-policy";
import { newPasswordSchema, registerSchema } from "@/lib/auth-schemas";

const ok = (pw: string, ctx = {}) => checkPasswordPolicy(pw, ctx);

describe("password policy (NIST, web-auth-security checklist)", () => {
  it("length boundaries: 11 refused, 12 accepted, 128 accepted, 129 refused", () => {
    expect(ok("Kx9-vw2pL_q")).toContain("too_short");
    expect(ok("Kx9-vw2pL_qz")).toEqual([]);
    const long = "Ab3$".repeat(32);
    expect([...long].length).toBe(PASSWORD_MAX);
    expect(ok(long)).toEqual([]);
    expect(ok(long + "x")).toContain("too_long");
  });

  it("counts characters, not UTF-16 units: 12 Cyrillic letters and 12 emoji pass", () => {
    expect(ok("щастливпрозо")).toEqual([]);
    expect(ok("🍺🍻🥨🧀🌭🍕🎸🎯🎲🎳🏀⚽")).toEqual([]);
    expect(ok("🍺🍻🥨🧀🌭🍕🎸🎯🎲🎳🏀")).toContain("too_short");
    expect(PASSWORD_MIN).toBe(12);
  });

  it("no composition rules: a lowercase passphrase with spaces passes", () => {
    expect(ok("correct horse battery staple")).toEqual([]);
    expect(ok("  leading and trailing  ")).toEqual([]);
  });

  it("refuses common, repetitive and personal passwords", () => {
    expect(ok("password123")).toContain("common");
    expect(ok("qwertyuiop12")).toContain("common");
    expect(ok("aaaaaaaaaaaa")).toContain("repetitive");
    expect(ok("abababababab")).toContain("repetitive");
    expect(ok("ivan.petrov.2026!", { email: "Ivan.Petrov@abv.bg" })).toContain("contains_identity");
    expect(ok("petrov-the-great", { name: "Иван Petrov" })).toContain("contains_identity");
    expect(ok("обичаммалцихмел")).toContain("contains_identity");
    expect(ok("")).toEqual(["empty"]);
  });

  it("normalizes with NFKC (full-width letters equal normal ones)", () => {
    expect(normalizePassword("ｐａｓｓ")).toBe("pass");
  });
});

describe("breached password check (HIBP k-anonymity)", () => {
  // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
  const suffix = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";
  const reply = (body: string, status = 200) => vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch;

  it("sends only the 5-character prefix and finds the suffix", async () => {
    const f = reply(`0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n${suffix}:9545824`);
    expect(await isBreachedPassword("password", f)).toBe(true);
    expect((f as unknown as { mock: { calls: string[][] } }).mock.calls[0][0]).toBe("https://api.pwnedpasswords.com/range/5BAA6");
  });

  it("padding rows (count 0) do not count", async () => {
    expect(await isBreachedPassword("password", reply(`${suffix}:0`))).toBe(false);
  });

  it("fails open when the service is down", async () => {
    expect(await isBreachedPassword("password", reply("", 503))).toBeNull();
    const boom = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await isBreachedPassword("password", boom)).toBeNull();
  });
});

describe("registration fields", () => {
  const good = {
    full_name: "Иван Петров",
    phone: "0888 123 456",
    email: " Ivan@Example.com ",
    password: "тъмна бира в петък",
    password_confirm: "тъмна бира в петък",
    adult: "on",
  };
  const errors = (over: Record<string, string>) => {
    const r = registerSchema.safeParse({ ...good, ...over });
    return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
  };

  it("accepts a valid form and normalizes the e-mail", () => {
    const r = registerSchema.safeParse(good);
    expect(r.success).toBe(true);
    expect(r.success && r.data.email).toBe("ivan@example.com");
  });

  it("name: first and last name, letters only, collapses spaces", () => {
    expect(errors({ full_name: "Иван" }).full_name).toBe("Въведи име и фамилия.");
    expect(errors({ full_name: "Иван 3" }).full_name).toMatch(/само букви/);
    expect(errors({ full_name: "<b>Ivan</b> X" }).full_name).toMatch(/само букви/);
    expect(errors({ full_name: "Анна-Мария  О'Нийл" })).toEqual({});
    expect(errors({ full_name: "А".repeat(41) + " " + "Б".repeat(40) }).full_name).toMatch(/до 80/);
  });

  it("phone: 9 to 15 digits, optional +, spaces and dashes allowed", () => {
    expect(errors({ phone: "+359 888 123 456" })).toEqual({});
    expect(errors({ phone: "02/123-456" }).phone).toBeDefined();
    expect(errors({ phone: "12345678" }).phone).toBeDefined();
    expect(errors({ phone: "1234567890123456" }).phone).toBeDefined();
    expect(errors({ phone: "" }).phone).toBe("Въведи телефон.");
  });

  it("e-mail: required and valid", () => {
    expect(errors({ email: "" }).email).toBe("Въведи имейл.");
    expect(errors({ email: "ivan@" }).email).toMatch(/валиден/);
  });

  it("password: policy and confirmation", () => {
    expect(errors({ password: "short", password_confirm: "short" }).password).toMatch(/поне 12/);
    expect(errors({ password_confirm: "друга парола тук" }).password_confirm).toBe("Паролите не съвпадат.");
    expect(errors({ password_confirm: "" }).password_confirm).toBe("Повтори паролата.");
    expect(errors({ password: "ivan-and-friends", password_confirm: "ivan-and-friends" }).password).toMatch(/имейла/);
  });

  it("reports every wrong field at once, password included (live checks need that)", () => {
    const r = registerSchema.safeParse({ full_name: "", phone: "", email: "", password: "кратка", password_confirm: "", adult: "" });
    expect(r.error?.issues.map((i) => String(i.path[0]))).toEqual(["full_name", "phone", "email", "adult", "password", "password_confirm"]);
  });

  it("18+ checkbox is required", () => {
    expect(errors({ adult: "" }).adult).toBe("Регистрацията е само за пълнолетни.");
  });

  it("new password (change/reset) uses the same rules with the user's e-mail", () => {
    const s = newPasswordSchema({ email: "maria@abv.bg" });
    expect(s.safeParse({ password: "maria-loves-ipa", password_confirm: "maria-loves-ipa" }).success).toBe(false);
    expect(s.safeParse({ password: "студена бира днес", password_confirm: "студена бира днес" }).success).toBe(true);
  });
});
