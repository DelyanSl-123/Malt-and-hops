const TZ = "Europe/Sofia";

const eur = new Intl.NumberFormat("bg-BG", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });

/** "€4.50" as in the design (symbol first, dot decimals). */
export function formatPrice(value: number): string {
  return `€${value.toFixed(2)}`;
}

/** Locale-aware price, e.g. for admin tables: "4,50 €". */
export function formatPriceLocale(value: number): string {
  return eur.format(value);
}

export function formatAbv(abv: number): string {
  return `${Number(abv).toFixed(1)}%`;
}

const BG_MONTHS_SHORT = ["ЯНУ", "ФЕВ", "МАР", "АПР", "МАЙ", "ЮНИ", "ЮЛИ", "АВГ", "СЕП", "ОКТ", "НОЕ", "ДЕК"];
const BG_WEEKDAYS_SHORT = ["НД", "ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ"];

/** Date parts in Sofia time. */
export function sofiaParts(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  const month = Number(get("month"));
  return {
    year: Number(get("year")),
    month,
    day: Number(get("day")),
    time: `${get("hour")}:${get("minute")}`.replace(/^24/, "00"),
    weekday: BG_WEEKDAYS_SHORT[weekdayIndex],
    monthShort: BG_MONTHS_SHORT[month - 1],
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

export function formatEventDate(iso: string): string {
  const p = sofiaParts(iso);
  return `${p.weekday} · ${p.day} ${p.monthShort}`;
}

export function formatDateLong(dateOrIso: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso) ? new Date(`${dateOrIso}T12:00:00Z`) : new Date(dateOrIso);
  return new Intl.DateTimeFormat("bg-BG", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
}

/** "2024-12-29" -> "декември 2024 г." */
export function formatMonthYear(date: string): string {
  return new Intl.DateTimeFormat("bg-BG", { timeZone: TZ, month: "long", year: "numeric" }).format(new Date(`${date}T12:00:00Z`));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("bg-BG", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Bulgarian plural for guests: "1 човек", "4 души". */
export function guestsLabel(n: number): string {
  return n === 1 ? "1 човек" : `${n} души`;
}

/** Bulgarian plural for beers: "1 бира", "12 бири". */
export function beersLabel(n: number): string {
  return n === 1 ? "1 бира" : `${n} бири`;
}

/** Latin slug from Bulgarian text (official streamlined transliteration). */
export function slugify(input: string): string {
  const map: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
    н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh",
    щ: "sht", ъ: "a", ь: "y", ю: "yu", я: "ya",
  };
  return input
    .toLowerCase()
    .split("")
    .map((c) => map[c] ?? c)
    .join("")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
