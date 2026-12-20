import { describe, expect, it } from "vitest";
import { beersLabel, formatAbv, formatPrice, guestsLabel, slugify, sofiaParts } from "@/lib/format";
import { AREAS, can, canDelete, isStaffRole, type Area, type Role } from "@/lib/roles";
import { isAllowedMediaUrl, isoToSofiaLocal, sofiaLocalToIso } from "@/lib/admin/schema";

describe("format", () => {
  it("formats prices and ABV like the design", () => {
    expect(formatPrice(4.5)).toBe("€4.50");
    expect(formatPrice(10)).toBe("€10.00");
    expect(formatAbv(6)).toBe("6.0%");
  });
  it("uses Bulgarian plurals", () => {
    expect(guestsLabel(1)).toBe("1 човек");
    expect(guestsLabel(4)).toBe("4 души");
    expect(beersLabel(1)).toBe("1 бира");
    expect(beersLabel(12)).toBe("12 бири");
  });
  it("transliterates Bulgarian slugs", () => {
    expect(slugify("Хмелна буря")).toBe("hmelna-burya");
    expect(slugify("  Щастлив Ъгъл!! ")).toBe("shtastliv-agal");
  });
  it("shows event dates in Sofia time", () => {
    const p = sofiaParts("2026-12-24T18:30:00Z");
    expect(p).toMatchObject({ day: 24, time: "20:30", weekday: "ЧТ", monthShort: "ДЕК", dateKey: "2026-12-24" });
  });
});

describe("Sofia local time <-> ISO", () => {
  it("handles winter (UTC+2) and summer (UTC+3)", () => {
    expect(sofiaLocalToIso("2026-12-24T19:30")).toBe("2026-12-24T17:30:00.000Z");
    expect(sofiaLocalToIso("2026-07-01T19:30")).toBe("2026-07-01T16:30:00.000Z");
  });
  it("round-trips", () => {
    for (const local of ["2026-12-24T19:30", "2026-07-01T00:15", "2027-03-28T12:00"]) {
      expect(isoToSofiaLocal(sofiaLocalToIso(local))).toBe(local);
    }
  });
});

describe("media URLs", () => {
  it.each([
    ["/images/pour.webp", true],
    ["https://abc.supabase.co/storage/v1/object/public/media/x.webp", true],
    ["data:image/webp;base64,AAA", true],
    ["//evil.com/x.png", false],
    ["https://evil.com/x.png", false],
    ["http://abc.supabase.co/storage/v1/object/public/media/x.webp", false],
    ["javascript:alert(1)", false],
    ["data:text/html,<script>", false],
  ])("%s allowed=%s", (url, allowed) => {
    expect(isAllowedMediaUrl(url)).toBe(allowed);
  });
});

describe("roles", () => {
  const areas = Object.keys(AREAS) as Area[];
  it("gives admin every area", () => {
    expect(areas.every((a) => can("admin", a))).toBe(true);
  });
  it("keeps staff out of users, settings, breweries and keg packages", () => {
    const denied = areas.filter((a) => !can("staff", a)).sort();
    expect(denied).toEqual(["audit", "breweries", "kegPackages", "settings", "users"]);
  });
  it("gives clients and guests no admin area", () => {
    for (const role of ["client", null, undefined] as (Role | null | undefined)[]) {
      expect(areas.some((a) => can(role, a))).toBe(false);
    }
  });
  it("only admin deletes; admin and staff are staff roles", () => {
    expect([canDelete("admin"), canDelete("staff"), canDelete("client")]).toEqual([true, false, false]);
    expect([isStaffRole("admin"), isStaffRole("staff"), isStaffRole("client")]).toEqual([true, true, false]);
  });
});
