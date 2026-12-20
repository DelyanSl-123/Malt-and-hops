import "server-only";
import { demoId, demoStore, type DemoStore } from "../demo-store";
import { serverClient } from "../supabase/server";
import { MEDIA_BUCKET } from "../supabase/config";
import type { ContactMessage, KegRequest, Reservation, Settings } from "../types";
import type { Role } from "../roles";
import { RESOURCES, type ResourceKey } from "./resources";
import { demoAuditChange } from "../demo-security";
import { getCurrentUser } from "../auth";

/** Demo mode only: record a data change in the in-memory audit log (Supabase does it with triggers). */
async function audit(table: string, id: string, before: Record<string, unknown> | null, after: Record<string, unknown> | null) {
  const actor = await getCurrentUser();
  demoAuditChange(actor?.id ?? null, table, id, before ? { ...before } : null, after ? { ...after } : null);
}

type Row = Record<string, unknown> & { id: string };

const DEMO_KEYS: Record<ResourceKey, keyof DemoStore> = {
  beers: "beers",
  breweries: "breweries",
  events: "events",
  gallery: "gallery",
  reviews: "reviews",
  "keg-packages": "kegPackages",
};

function demoRows(key: ResourceKey): Row[] {
  return demoStore()[DEMO_KEYS[key]] as unknown as Row[];
}

function fail(scope: string, error: { message: string; code?: string } | null): never {
  console.error(`[admin] ${scope}`, error);
  if (error?.code === "23505") throw new Error("Вече има запис с този адрес (slug). Смени го.");
  if (error?.code === "23503") throw new Error("Записът се използва другаде (напр. пивоварна с бири) и не може да бъде изтрит.");
  if (error?.code === "42501") throw new Error("Нямаш права за това действие.");
  throw new Error("Грешка при запис в базата. Опитай отново.");
}

export async function listResource(key: ResourceKey): Promise<Row[]> {
  const cfg = RESOURCES[key];
  const db = await serverClient();
  if (!db) {
    const rows = [...demoRows(key)];
    const [o] = cfg.order;
    return rows.sort((a, b) => {
      const av = a[o.column] as string | number;
      const bv = b[o.column] as string | number;
      return (av > bv ? 1 : av < bv ? -1 : 0) * (o.ascending ? 1 : -1);
    });
  }
  let q = db.from(cfg.table).select("*");
  for (const o of cfg.order) q = q.order(o.column, { ascending: o.ascending });
  const { data, error } = await q.limit(500);
  if (error) fail(`list ${key}`, error);
  return (data as Row[]) ?? [];
}

export async function getResource(key: ResourceKey, id: string): Promise<Row | null> {
  const db = await serverClient();
  if (!db) return demoRows(key).find((r) => r.id === id) ?? null;
  const { data, error } = await db.from(RESOURCES[key].table).select("*").eq("id", id).maybeSingle();
  if (error) fail(`get ${key}`, error);
  return (data as Row) ?? null;
}

export async function saveResource(key: ResourceKey, id: string | null, values: Record<string, unknown>): Promise<string> {
  const db = await serverClient();
  if (!db) {
    const rows = demoRows(key);
    if ("slug" in values && rows.some((r) => r.slug === values.slug && r.id !== id)) {
      throw new Error("Вече има запис с този адрес (slug). Смени го.");
    }
    if (id) {
      const row = rows.find((r) => r.id === id);
      if (!row) throw new Error("Записът не е намерен.");
      const before = { ...row };
      Object.assign(row, values);
      await audit(RESOURCES[key].table, id, before, row);
      return id;
    }
    const newId = demoId(key);
    const created = { ...values, id: newId, created_at: new Date().toISOString() } as Row;
    rows.push(created);
    await audit(RESOURCES[key].table, newId, null, created);
    return newId;
  }
  const table = RESOURCES[key].table;
  if (id) {
    const { error } = await db.from(table).update(values).eq("id", id);
    if (error) fail(`update ${key}`, error);
    return id;
  }
  const { data, error } = await db.from(table).insert(values).select("id").single();
  if (error) fail(`insert ${key}`, error);
  return (data as { id: string }).id;
}

export async function deleteResource(key: ResourceKey, id: string): Promise<void> {
  const db = await serverClient();
  if (!db) {
    if (key === "breweries" && demoStore().beers.some((b) => b.brewery_id === id)) {
      throw new Error("Записът се използва другаде (напр. пивоварна с бири) и не може да бъде изтрит.");
    }
    const rows = demoRows(key);
    const i = rows.findIndex((r) => r.id === id);
    if (i >= 0) {
      const [gone] = rows.splice(i, 1);
      await audit(RESOURCES[key].table, id, gone, null);
    }
    return;
  }
  const { error } = await db.from(RESOURCES[key].table).delete().eq("id", id);
  if (error) fail(`delete ${key}`, error);
}

/** Uploads a file to Supabase Storage and returns its public URL (data URL in demo mode). */
export async function uploadMedia(folder: string, file: File): Promise<string> {
  const ok = /^(image\/(jpeg|png|webp|avif)|video\/(mp4|webm))$/.test(file.type);
  if (!ok) throw new Error("Позволени са JPG, PNG, WebP, AVIF, MP4 и WebM.");
  const limit = file.type.startsWith("video/") ? 50 : 10;
  if (file.size > limit * 1024 * 1024) throw new Error(`Файлът е над ${limit} MB.`);

  const db = await serverClient();
  if (!db) {
    if (file.size > 2 * 1024 * 1024) throw new Error("В демо режим файловете са до 2 MB.");
    const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    return `data:${file.type};base64,${b64}`;
  }
  // Extension from the checked MIME type, not from the client's file name.
  const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) fail("upload", error as { message: string });
  return db.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

// --- Requests ---------------------------------------------------------------

export async function listReservations(): Promise<Reservation[]> {
  const db = await serverClient();
  if (!db) return [...demoStore().reservations].sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const { data, error } = await db.from("reservations").select("*").gte("date", since).order("date", { ascending: true }).order("time").limit(500);
  if (error) fail("reservations", error);
  return (data as Reservation[]) ?? [];
}

export async function setReservationStatus(id: string, status: Reservation["status"]) {
  const db = await serverClient();
  if (!db) {
    const r = demoStore().reservations.find((x) => x.id === id);
    if (r) {
      const before = { ...r };
      r.status = status;
      await audit("reservations", id, before, r);
    }
    return;
  }
  const { error } = await db.from("reservations").update({ status }).eq("id", id);
  if (error) fail("reservation status", error);
}

export async function deleteReservation(id: string) {
  const db = await serverClient();
  if (!db) {
    const s = demoStore();
    const gone = s.reservations.find((r) => r.id === id);
    s.reservations = s.reservations.filter((r) => r.id !== id);
    if (gone) await audit("reservations", id, gone, null);
    return;
  }
  const { error } = await db.from("reservations").delete().eq("id", id);
  if (error) fail("reservation delete", error);
}

export async function listKegRequests(): Promise<KegRequest[]> {
  const db = await serverClient();
  if (!db) return [...demoStore().kegRequests].sort((a, b) => a.event_date.localeCompare(b.event_date));
  const { data, error } = await db.from("keg_requests").select("*").order("event_date", { ascending: true }).limit(500);
  if (error) fail("keg requests", error);
  return (data as KegRequest[]) ?? [];
}

export async function setKegRequestStatus(id: string, status: KegRequest["status"]) {
  const db = await serverClient();
  if (!db) {
    const r = demoStore().kegRequests.find((x) => x.id === id);
    if (r) {
      const before = { ...r };
      r.status = status;
      await audit("keg_requests", id, before, r);
    }
    return;
  }
  const { error } = await db.from("keg_requests").update({ status }).eq("id", id);
  if (error) fail("keg status", error);
}

export async function listMessages(): Promise<ContactMessage[]> {
  const db = await serverClient();
  if (!db) return [...demoStore().messages];
  const { data, error } = await db.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) fail("messages", error);
  return (data as ContactMessage[]) ?? [];
}

export async function setMessageHandled(id: string, handled: boolean) {
  const db = await serverClient();
  if (!db) {
    const m = demoStore().messages.find((x) => x.id === id);
    if (m) {
      const before = { ...m };
      m.handled = handled;
      await audit("contact_messages", id, before, m);
    }
    return;
  }
  const { error } = await db.from("contact_messages").update({ handled }).eq("id", id);
  if (error) fail("message", error);
}

// --- Users ------------------------------------------------------------------

export type AdminUser = { id: string; email: string; full_name: string; phone: string; role: Role; created_at: string };

export async function listUsers(): Promise<AdminUser[]> {
  const db = await serverClient();
  if (!db) return demoStore().users.map(({ id, email, full_name, phone, role, created_at }) => ({ id, email, full_name, phone, role, created_at }));
  const { data, error } = await db.rpc("admin_list_users");
  if (error) fail("users", error);
  return (data as AdminUser[]) ?? [];
}

export async function setUserRole(actorId: string, id: string, role: Role) {
  if (actorId === id && role !== "admin") throw new Error("Не можеш да махнеш собствените си админ права.");
  const db = await serverClient();
  if (!db) {
    const u = demoStore().users.find((x) => x.id === id);
    if (u) {
      const before = { role: u.role };
      u.role = role;
      await audit("profiles", id, before, { role });
    }
    return;
  }
  const { error } = await db.rpc("set_user_role", { target: id, new_role: role });
  if (error) fail("role", error);
}

// --- Settings ---------------------------------------------------------------

export async function saveSettings(values: Partial<Settings>) {
  const db = await serverClient();
  if (!db) {
    const before = { ...demoStore().settings };
    Object.assign(demoStore().settings, values);
    await audit("settings", "1", before, demoStore().settings);
    return;
  }
  const { error } = await db.from("settings").update({ ...values, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) fail("settings", error);
}

// --- Dashboard --------------------------------------------------------------

export async function dashboardCounts(today: string) {
  const [reservations, kegs, messages] = await Promise.all([listReservations(), listKegRequests(), listMessages()]);
  return {
    reservationsToday: reservations.filter((r) => r.date === today && r.status !== "cancelled"),
    newReservations: reservations.filter((r) => r.status === "new" && r.date >= today).length,
    guestsToday: reservations.filter((r) => r.date === today && r.status !== "cancelled").reduce((n, r) => n + r.guests, 0),
    newKegRequests: kegs.filter((k) => k.status === "new").length,
    upcomingKegs: kegs.filter((k) => k.event_date >= today && ["new", "confirmed"].includes(k.status)).slice(0, 5),
    unreadMessages: messages.filter((m) => !m.handled).length,
  };
}
