import type { Settings } from "./types";

/**
 * Helpers that turn the bar's settings (one record, edited in the admin panel)
 * into links and structured data, so the header, footer, Contact page and the
 * JSON-LD all read the same values.
 */

const DAYS = {
  Mo: "Monday",
  Tu: "Tuesday",
  We: "Wednesday",
  Th: "Thursday",
  Fr: "Friday",
  Sa: "Saturday",
  Su: "Sunday",
} as const;
type DayCode = keyof typeof DAYS;
const ORDER = Object.keys(DAYS) as DayCode[];

export type OpeningHoursSpec = {
  "@type": "OpeningHoursSpecification";
  dayOfWeek: string[];
  opens: string;
  closes: string;
};

const TIME = "([01]\\d|2[0-4]):[0-5]\\d";
const DAY = "(Mo|Tu|We|Th|Fr|Sa|Su)";
const RULE = new RegExp(`^${DAY}(?:-${DAY})?(?:,${DAY}(?:-${DAY})?)* (${TIME})-(${TIME})$`);

/** One rule per line or `;`, e.g. `Tu-Su 16:00-01:00` or `Mo-Th 16:00-00:00; Fr,Sa 16:00-02:00`. */
export const OPENING_HOURS_PATTERN = RULE;

function expandDays(part: string): DayCode[] {
  const [from, to] = part.split("-") as [DayCode, DayCode | undefined];
  if (!to) return [from];
  const a = ORDER.indexOf(from);
  const b = ORDER.indexOf(to);
  const out: DayCode[] = [];
  for (let i = a; ; i = (i + 1) % 7) {
    out.push(ORDER[i]);
    if (i === b) break;
  }
  return out;
}

/** Splits the admin text into rules; empty lines are ignored. */
export function openingHoursRules(text: string): string[] {
  return text
    .split(/[;\n]/)
    .map((r) => r.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

/** True when every rule is in the `Tu-Su 16:00-01:00` format. */
export function isValidOpeningHours(text: string): boolean {
  const rules = openingHoursRules(text);
  return rules.length > 0 && rules.every((r) => RULE.test(r));
}

/** schema.org openingHoursSpecification; invalid rules are skipped. */
export function openingHoursSpecification(text: string): OpeningHoursSpec[] {
  return openingHoursRules(text)
    .filter((r) => RULE.test(r))
    .map((r) => {
      const [days, times] = r.split(" ");
      const [opens, closes] = times.split("-");
      const dayOfWeek = days.split(",").flatMap(expandDays).map((d) => DAYS[d]);
      return { "@type": "OpeningHoursSpecification", dayOfWeek, opens, closes };
    });
}

/** `tel:` href from a displayed phone number. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function instagramUrl(handle: string): string | null {
  return handle ? `https://www.instagram.com/${handle}/` : null;
}

export type SocialLink = { key: "instagram" | "facebook" | "google"; label: string; href: string };

/** Public profiles of the bar, in display order; empty ones are left out. */
export function socialLinks(s: Settings): SocialLink[] {
  const links: (SocialLink | null)[] = [
    s.instagram ? { key: "instagram", label: `@${s.instagram}`, href: instagramUrl(s.instagram)! } : null,
    s.facebook_url ? { key: "facebook", label: "Facebook", href: s.facebook_url } : null,
    s.google_maps_url ? { key: "google", label: "Google Maps", href: s.google_maps_url } : null,
  ];
  return links.filter((l): l is SocialLink => l !== null);
}

/** Minutes from midnight for `HH:MM`. */
function minutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** JS weekday (0 = Sunday) for each schema.org day name. */
const WEEKDAY_INDEX: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

/**
 * Opening window per weekday (0 = Sunday) in minutes from midnight; a close at or
 * before the opening time means after midnight (`16:00-02:00` → 960–1560).
 * Days missing from the map are closed. Empty or invalid text = open every day.
 */
export function openingWindows(text: string): Map<number, { opens: number; closes: number }> | null {
  const specs = openingHoursSpecification(text);
  if (!specs.length) return null;
  const out = new Map<number, { opens: number; closes: number }>();
  for (const s of specs) {
    const opens = minutes(s.opens);
    let closes = minutes(s.closes);
    if (closes <= opens) closes += 24 * 60;
    for (const day of s.dayOfWeek) out.set(WEEKDAY_INDEX[day], { opens, closes });
  }
  return out;
}

/** Last table can be booked this long before closing. */
export const LAST_TABLE_BEFORE_CLOSE_MIN = 60;

/** Weekday (0 = Sunday) of a YYYY-MM-DD date. */
export function weekdayOf(isoDate: string): number {
  return new Date(`${isoDate}T12:00:00Z`).getUTCDay();
}

/** True when the bar works on that date (by the admin's opening hours). */
export function isOpenOn(isoDate: string, openingHours: string): boolean {
  const w = openingWindows(openingHours);
  return !w || w.has(weekdayOf(isoDate));
}

/**
 * Whether a table can be booked for `time` on `date`: the bar works that day, the
 * time is within its hours (up to an hour before closing) and, for today, not past.
 */
export function isBookableSlot(
  date: string,
  time: string,
  openingHours: string,
  now: { today: string; time: string },
): boolean {
  if (date < now.today) return false;
  if (date === now.today && minutes(time) <= minutes(now.time)) return false;
  const w = openingWindows(openingHours);
  if (!w) return true;
  const win = w.get(weekdayOf(date));
  if (!win) return false;
  const t = minutes(time);
  return t >= win.opens && t <= win.closes - LAST_TABLE_BEFORE_CLOSE_MIN;
}
