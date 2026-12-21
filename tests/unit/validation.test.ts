import { describe, expect, it } from "vitest";
import { addDays, contactSchema, fieldErrors, kegRequestSchema, reservationSchema, sofiaNowTime, sofiaToday } from "@/lib/validation";

// 2026-12-18 is a Friday; 2026-12-21 is a Monday.
const TODAY = "2026-12-18";

const reservation = {
  date: "2026-12-19",
  time: "19:00",
  guests: "4",
  name: "Иван Петров",
  phone: "+359 88 123 4567",
  email: "",
  note: "",
  adults: "on",
  website: "",
};

describe("dates", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("uses Sofia time for today", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Sofia.
    expect(sofiaToday(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("reservationSchema", () => {
  const schema = reservationSchema(TODAY);
  const errorsFor = (patch: Record<string, string | undefined>) => {
    const r = schema.safeParse({ ...reservation, ...patch });
    return r.success ? {} : fieldErrors(r.error);
  };

  it("rejects a closed day and a time already past", () => {
    // TODAY is a Friday; the bar works Tue–Sun, so Monday 21 Dec is closed.
    const hours = reservationSchema(TODAY, { openingHours: "Tu-Su 16:00-01:00", nowTime: "20:10" });
    const errs = (patch: Record<string, string>) => {
      const r = hours.safeParse({ ...reservation, ...patch });
      return r.success ? {} : fieldErrors(r.error);
    };
    expect(errs({ date: "2026-12-21" }).date).toMatch(/не работим/);
    expect(errs({ date: TODAY, time: "20:00" }).time).toMatch(/час/);
    expect(errs({ date: TODAY, time: "20:30" })).toEqual({});
  });

  it("reads the Sofia clock as HH:MM", () => {
    expect(sofiaNowTime(new Date("2026-12-18T18:05:00Z"))).toBe("20:05");
  });

  it("accepts a valid booking and coerces values", () => {
    const r = schema.parse(reservation);
    expect(r.guests).toBe(4);
    expect(r.adults).toBe(true);
    expect(r.email).toBeUndefined();
  });
  it("accepts today and rejects yesterday", () => {
    expect(errorsFor({ date: TODAY })).toEqual({});
    expect(errorsFor({ date: "2026-12-17" }).date).toMatch(/миналото/);
  });
  it("accepts every day of the week, Monday too", () => {
    expect(errorsFor({ date: "2026-12-21" })).toEqual({});
  });
  it("accepts 60 days ahead but not 61", () => {
    const d60 = addDays(TODAY, 60);
    const d61 = addDays(TODAY, 61);
    expect(errorsFor({ date: d60 })).toEqual({});
    expect(errorsFor({ date: d61 }).date).toBeDefined();
  });
  it.each([
    ["0", true],
    ["1", false],
    ["10", false],
    ["11", true],
    ["2.5", true],
  ])("guests=%s invalid=%s", (guests, invalid) => {
    expect(Boolean(errorsFor({ guests }).guests)).toBe(invalid);
  });
  it("only allows listed times", () => {
    expect(errorsFor({ time: "13:30" }).time).toBeDefined();
    expect(errorsFor({ time: "23:30" }).time).toBeDefined();
  });
  it("requires name, valid phone and the 18+ confirmation", () => {
    const e = errorsFor({ name: " A ", phone: "abc", adults: undefined });
    expect(Object.keys(e).sort()).toEqual(["adults", "name", "phone"]);
  });
  it("rejects a bad e-mail but allows none", () => {
    expect(errorsFor({ email: "not-an-email" }).email).toBeDefined();
  });
  it("blocks bots that fill the honeypot", () => {
    expect(errorsFor({ website: "http://spam" }).website).toBeDefined();
  });
  it("rejects unknown fields", () => {
    expect(schema.safeParse({ ...reservation, status: "confirmed" }).success).toBe(false);
  });
});

describe("kegRequestSchema", () => {
  const schema = kegRequestSchema(TODAY);
  const keg = {
    package_id: "keg-30",
    quantity: "1",
    event_date: addDays(TODAY, 2),
    delivery: "",
    name: "Георги Димитров",
    phone: "0888123456",
    adult: "on",
  };
  const errorsFor = (patch: Record<string, string | undefined>) => {
    const r = schema.safeParse({ ...keg, ...patch });
    return r.success ? {} : fieldErrors(r.error);
  };

  it("accepts pickup with two days notice", () => {
    expect(errorsFor({})).toEqual({});
  });
  it("needs at least two days notice", () => {
    expect(errorsFor({ event_date: addDays(TODAY, 1) }).event_date).toMatch(/2 дни/);
  });
  it("needs an address for delivery", () => {
    expect(errorsFor({ delivery: "on" }).address).toBeDefined();
    expect(errorsFor({ delivery: "on", address: "София, кв. Лозенец" })).toEqual({});
  });
  it("limits kegs to 1–5", () => {
    expect(errorsFor({ quantity: "0" }).quantity).toBeDefined();
    expect(errorsFor({ quantity: "5" })).toEqual({});
    expect(errorsFor({ quantity: "6" }).quantity).toBeDefined();
  });
  it("requires the 18+ confirmation", () => {
    expect(errorsFor({ adult: undefined }).adult).toBeDefined();
  });
});

describe("contactSchema", () => {
  it("needs a valid e-mail and a real message", () => {
    expect(contactSchema.safeParse({ email: "a@b.bg", message: "Здравейте, имате ли места?" }).success).toBe(true);
    expect(contactSchema.safeParse({ email: "a@b", message: "Здравейте, имате ли места?" }).success).toBe(false);
    expect(contactSchema.safeParse({ email: "a@b.bg", message: "Здр" }).success).toBe(false);
  });
});
