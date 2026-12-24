import { describe, expect, it } from "vitest";
import { isBookableSlot, isOpenOn, isValidOpeningHours, openingHoursSpecification, socialLinks, telHref } from "@/lib/business";
import { barJsonLd } from "@/components/site/json-ld";
import { seedSettings } from "@/lib/seed";
import { contactRow, contactSchema } from "@/lib/validation";

describe("opening hours", () => {
  it("turns the admin text into schema.org specifications", () => {
    expect(openingHoursSpecification("Tu-Su 16:00-01:00")).toEqual([
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: "16:00",
        closes: "01:00",
      },
    ]);
  });
  it("supports several rules, day lists and ranges across Sunday", () => {
    const spec = openingHoursSpecification("Mo-Th 16:00-00:00; Fr,Sa 16:00-02:00\nSu-Mo 12:00-18:00");
    expect(spec.map((s) => s.dayOfWeek)).toEqual([
      ["Monday", "Tuesday", "Wednesday", "Thursday"],
      ["Friday", "Saturday"],
      ["Sunday", "Monday"],
    ]);
  });
  it("rejects free text", () => {
    expect(isValidOpeningHours("Вт–Нд 16:00–01:00")).toBe(false);
    expect(isValidOpeningHours("")).toBe(false);
    expect(isValidOpeningHours("Tu-Su 16:00-01:00")).toBe(true);
  });
});

describe("contact links", () => {
  it("builds a tel: link without spaces", () => {
    expect(telHref("+359 88 000 0000")).toBe("tel:+359880000000");
  });
  it("lists only the profiles that are filled in", () => {
    expect(socialLinks({ ...seedSettings, facebook_url: "", google_maps_url: "" }).map((l) => l.key)).toEqual(["instagram"]);
    const all = socialLinks({
      ...seedSettings,
      facebook_url: "https://www.facebook.com/malcihmel",
      google_maps_url: "https://maps.app.goo.gl/abc123",
    });
    expect(all.map((l) => l.href)).toEqual([
      "https://www.instagram.com/malcihmel/",
      "https://www.facebook.com/malcihmel",
      "https://maps.app.goo.gl/abc123",
    ]);
  });
  it("puts hours, sameAs and hasMap into the bar's structured data", () => {
    const ld = barJsonLd({ ...seedSettings, google_maps_url: "https://maps.app.goo.gl/abc123" }) as Record<string, unknown>;
    expect(ld.telephone).toBe(seedSettings.phone);
    expect(ld.hasMap).toBe("https://maps.app.goo.gl/abc123");
    expect(ld.sameAs).toContain("https://maps.app.goo.gl/abc123");
    expect(ld.openingHoursSpecification).toHaveLength(1);
    expect(barJsonLd(seedSettings)).not.toHaveProperty("hasMap");
  });
});

describe("contact form phone", () => {
  const base = { email: "ivan@primer.bg", message: "Здравейте, имате ли място?", website: "" };
  it("is optional", () => {
    const r = contactSchema.safeParse({ ...base, phone: "" });
    expect(r.success).toBe(true);
    expect(contactRow(r.data!)).toEqual({ email: base.email, message: base.message });
  });
  it("is validated and saved when given", () => {
    expect(contactSchema.safeParse({ ...base, phone: "abc" }).success).toBe(false);
    const r = contactSchema.safeParse({ ...base, phone: "+359 88 123 4567" });
    expect(contactRow(r.data!)).toEqual({ email: base.email, phone: "+359 88 123 4567", message: base.message });
  });
});

describe("reservation slots from opening hours", () => {
  // 2026-12-21 is a Monday, 2026-12-22 a Tuesday.
  const HOURS = "Tu-Su 16:00-01:00";
  const morning = { today: "2026-12-21", time: "10:00" };

  it("closes the days that are not in the opening hours", () => {
    expect(isOpenOn("2026-12-21", HOURS)).toBe(false);
    expect(isOpenOn("2026-12-22", HOURS)).toBe(true);
    expect(isBookableSlot("2026-12-21", "19:00", HOURS, morning)).toBe(false);
  });

  it("treats empty or invalid hours as open every day", () => {
    expect(isOpenOn("2026-12-21", "")).toBe(true);
    expect(isBookableSlot("2026-12-21", "14:00", "нещо", morning)).toBe(true);
  });

  it("allows times from opening until an hour before closing, also after midnight", () => {
    expect(isBookableSlot("2026-12-22", "15:30", HOURS, morning)).toBe(false);
    expect(isBookableSlot("2026-12-22", "16:00", HOURS, morning)).toBe(true);
    expect(isBookableSlot("2026-12-22", "23:00", HOURS, morning)).toBe(true);
    expect(isBookableSlot("2026-12-22", "23:00", "Tu 16:00-23:30", morning)).toBe(false);
  });

  it("makes times that are already past today inactive", () => {
    const evening = { today: "2026-12-22", time: "19:05" };
    expect(isBookableSlot("2026-12-22", "19:00", HOURS, evening)).toBe(false);
    expect(isBookableSlot("2026-12-22", "19:30", HOURS, evening)).toBe(true);
    expect(isBookableSlot("2026-12-23", "16:00", HOURS, evening)).toBe(true);
    expect(isBookableSlot("2026-12-21", "20:00", HOURS, evening)).toBe(false);
  });
});
