import { z } from "zod";
import { isBookableSlot, isOpenOn } from "./business";

/** Table reservations accepted online; bigger groups call the bar. */
export const MAX_GUESTS_ONLINE = 10;
export const RESERVATION_DAYS_AHEAD = 60;
/** Kegs need two days to prepare and are booked up to six months ahead. */
export const KEG_MIN_NOTICE_DAYS = 2;
export const KEG_MAX_DAYS_AHEAD = 180;
export const MAX_KEGS_PER_REQUEST = 5;

/** Bookable times (bar is open every day 14:00–02:00, last table at 23:00). */
export const RESERVATION_TIMES = [
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "18:30",
  "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30", "23:00",
];

const phoneRegex = /^\+?[0-9\s\-()]{7,20}$/;

/** Today in Sofia as YYYY-MM-DD. */
export function sofiaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia" }).format(now);
}

/** Current time in Sofia as HH:MM. */
export function sofiaNowTime(now = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Sofia", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}


const name = z.string().trim().min(2, "Въведи име (поне 2 букви).").max(80, "Името е твърде дълго.");
const phone = z.string().trim().regex(phoneRegex, "Въведи валиден телефон, напр. +359 88 123 4567.");
const optionalEmail = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(z.email("Невалиден имейл.").optional());
const note = z
  .string()
  .trim()
  .max(500, "Бележката е до 500 знака.")
  .optional()
  .transform((v) => v || undefined);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Избери дата.");
/** Hidden "website" field. Real people leave it empty; simple bots fill it in. */
const honeypot = z.string().max(0, "Спам.").optional();
const checkbox = (message: string) =>
  z.preprocess((v) => v === true || v === "on" || v === "true", z.literal(true, { error: message }));

/**
 * `openingHours` (admin "Работно време", e.g. `Tu-Su 16:00-01:00`) closes the days the
 * bar does not work; `nowTime` (Sofia, HH:MM) rejects times already past today.
 */
export function reservationSchema(
  today = sofiaToday(),
  { openingHours = "", nowTime }: { openingHours?: string; nowTime?: string } = {},
) {
  const last = addDays(today, RESERVATION_DAYS_AHEAD);
  return z
    .object({
      date: isoDate
        .refine((d) => d >= today, "Датата е в миналото.")
        .refine((d) => d <= last, `Резервации до ${RESERVATION_DAYS_AHEAD} дни напред.`),
      time: z.enum(RESERVATION_TIMES, { error: "Избери час." }),
      guests: z.coerce
        .number({ error: "Избери брой гости." })
        .int()
        .min(1, "Поне 1 гост.")
        .max(MAX_GUESTS_ONLINE, `Онлайн приемаме до ${MAX_GUESTS_ONLINE} души. За по-големи групи се обади.`),
      name,
      phone,
      email: optionalEmail,
      note,
      event_id: z
        .string()
        .max(64)
        .optional()
        .transform((v) => v || undefined),
      adults: checkbox("Потвърди, че всички гости са над 18 г."),
      website: honeypot,
    })
    .strict()
    .superRefine((r, ctx) => {
      if (r.date < today || r.date > last) return;
      if (!isOpenOn(r.date, openingHours)) {
        ctx.addIssue({ code: "custom", path: ["date"], message: "В този ден не работим. Избери друг ден." });
      } else if (!isBookableSlot(r.date, r.time, openingHours, { today, time: nowTime ?? "00:00" })) {
        ctx.addIssue({ code: "custom", path: ["time"], message: "Този час вече не е свободен. Избери друг час." });
      }
    });
}

export type ReservationInput = z.infer<ReturnType<typeof reservationSchema>>;

export function kegRequestSchema(today = sofiaToday()) {
  const first = addDays(today, KEG_MIN_NOTICE_DAYS);
  const last = addDays(today, KEG_MAX_DAYS_AHEAD);
  return z
    .object({
      package_id: z.string().min(1, "Избери кег.").max(64),
      quantity: z.coerce
        .number()
        .int()
        .min(1, "Поне 1 кег.")
        .max(MAX_KEGS_PER_REQUEST, `До ${MAX_KEGS_PER_REQUEST} кега онлайн. За повече се обади.`),
      event_date: isoDate
        .refine((d) => d >= first, `Нужни са ни поне ${KEG_MIN_NOTICE_DAYS} дни за подготовка.`)
        .refine((d) => d <= last, "Приемаме заявки до 6 месеца напред."),
      beer_preference: z
        .string()
        .trim()
        .max(120)
        .optional()
        .transform((v) => v || undefined),
      delivery: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
      address: z
        .string()
        .trim()
        .max(200)
        .optional()
        .transform((v) => v || undefined),
      name,
      phone,
      email: optionalEmail,
      note,
      adult: checkbox("Потвърди, че си над 18 г."),
      website: honeypot,
    })
    .strict()
    .superRefine((v, ctx) => {
      if (v.delivery && (!v.address || v.address.length < 5)) {
        ctx.addIssue({ code: "custom", path: ["address"], message: "Въведи адрес за доставка." });
      }
    });
}

export type KegRequestInput = z.infer<ReturnType<typeof kegRequestSchema>>;

export const contactSchema = z
  .object({
    email: z.string().trim().max(120).pipe(z.email("Въведи валиден имейл.")),
    phone: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined)
      .pipe(z.string().regex(phoneRegex, "Въведи валиден телефон, напр. +359 88 123 4567.").optional()),
    message: z.string().trim().min(10, "Съобщението е твърде кратко.").max(2000, "Съобщението е до 2000 знака."),
    website: honeypot,
  })
  .strict();

export type ContactInput = z.infer<typeof contactSchema>;

/** Row for `contact_messages`; the phone column is only sent when filled in. */
export function contactRow(d: ContactInput): { email: string; message: string; phone?: string } {
  return d.phone ? { email: d.email, phone: d.phone, message: d.message } : { email: d.email, message: d.message };
}

export type FieldErrors = Record<string, string>;

/** First message per field, keyed by field name, for inline form errors. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

export function formDataToObject(fd: FormData, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) {
    const v = fd.get(key);
    if (typeof v === "string") out[key] = v;
  }
  return out;
}
