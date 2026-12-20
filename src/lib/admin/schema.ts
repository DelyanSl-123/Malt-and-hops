import { z } from "zod";
import { slugify } from "../format";
import type { Field } from "./resources";

/** "2026-12-24T19:30" in Sofia local time -> ISO string in UTC. */
export function sofiaLocalToIso(local: string): string {
  const [d, t] = local.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [hh, mm] = t.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, day, hh, mm);
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(guess));
  const get = (type: string) => Number(p.find((x) => x.type === type)?.value);
  const asSofia = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  const offset = asSofia - guess; // +2h in winter, +3h in summer
  return new Date(guess - offset).toISOString();
}

/** ISO string -> value for <input type="datetime-local"> in Sofia time. */
export function isoToSofiaLocal(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour").replace("24", "00")}:${get("minute")}`;
}

/** Media must be our own files: site paths, Supabase Storage or a fresh upload (data URL in demo mode). */
export function isAllowedMediaUrl(url: string): boolean {
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  if (url.startsWith("data:image/") || url.startsWith("data:video/")) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

function fieldSchema(f: Field): z.ZodType {
  const req = (msg = `Попълни „${f.label}“.`) => msg;
  switch (f.type) {
    case "text":
    case "textarea": {
      let s = z.string().trim().max(f.maxLength ?? 2000, `Максимум ${f.maxLength ?? 2000} знака.`);
      if (f.required) s = s.min(1, req());
      return f.required ? s : s.transform((v) => (v === "" ? null : v));
    }
    case "slug":
      return z
        .string()
        .trim()
        .max(80)
        .refine((v) => v === "" || /^[a-z0-9-]+$/.test(v), "Само малки латински букви, цифри и тирета.");
    case "number": {
      let n = z.number({ error: "Въведи число." });
      if (f.min !== undefined) n = n.min(f.min, `Минимум ${f.min}.`);
      if (f.max !== undefined) n = n.max(f.max, `Максимум ${f.max}.`);
      if (f.step === 1) n = n.int("Цяло число.");
      return z.preprocess((v) => (v === "" || v == null ? null : Number(String(v).replace(",", "."))), f.required ? n : n.nullable());
    }
    case "boolean":
      return z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
    case "select":
      return z.enum((f.options ?? []).map((o) => o.value) as [string, ...string[]], { error: req(`Избери „${f.label}“.`) });
    case "brewery":
      return z.string().min(1, req(`Избери „${f.label}“.`));
    case "tags":
      return z.preprocess(
        (v) =>
          String(v ?? "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        z.array(z.string().max(60)).max(20),
      );
    case "datetime":
      return z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, req("Избери дата и час."))
        .transform(sofiaLocalToIso);
    case "date": {
      const s = z.string().trim().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Избери дата.");
      return f.required ? s.refine((v) => v !== "", req("Избери дата.")) : s.transform((v) => (v === "" ? null : v));
    }
    case "image": {
      const s = z.string().trim().max(3_000_000).refine((v) => v === "" || isAllowedMediaUrl(v), "Невалиден файл или адрес.");
      return f.required ? s.refine((v) => v !== "", req("Добави файл.")) : s.transform((v) => (v === "" ? null : v));
    }
  }
}

export function buildSchema(fields: Field[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of fields) shape[f.name] = fieldSchema(f);
  return z.object(shape).transform((data) => {
    for (const f of fields) {
      if (f.type === "slug" && !data[f.name] && f.from) data[f.name] = slugify(String(data[f.from] ?? "")) || `item-${Date.now()}`;
    }
    return data as Record<string, unknown>;
  });
}
