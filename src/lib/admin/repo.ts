import "server-only";
import { demoId, demoStore, type DemoStore } from "../demo-store";
import { serverClient } from "../supabase/server";
import { isKegClosed } from "../keg-status";
import type { ContactMessage, KegRequest, Reservation, Settings } from "../types";
import type { Role } from "../roles";
import type { ResourceKey } from "./resources";
import { RESOURCES } from "./resources";
import { checkMediaFile, dbRepo, summarize, type AdminUser, type Row } from "./db-repo";
import { demoAuditChange } from "../demo-security";
import { getCurrentUser } from "../auth";

export type { AdminUser };

// Supabase queries live in ./db-repo (shared with the static demo); this file adds the
// request's session and the in-memory demo store used when Supabase is not configured.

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

/** Demo mode only: record a data change in the in-memory audit log (Supabase does it with triggers). */
async function audit(table: string, id: string, before: Record<string, unknown> | null, after: Record<string, unknown> | null) {
  const actor = await getCurrentUser();
  demoAuditChange(actor?.id ?? null, table, id, before ? { ...before } : null, after ? { ...after } : null);
}

async function repo() {
  const db = await serverClient();
  return db ? dbRepo(db) : null;
}

export async function listResource(key: ResourceKey): Promise<Row[]> {
  const r = await repo();
  if (r) return r.listResource(key);
  const rows = [...demoRows(key)];
  const [o] = RESOURCES[key].order;
  return rows.sort((a, b) => {
    const av = a[o.column] as string | number;
    const bv = b[o.column] as string | number;
    return (av > bv ? 1 : av < bv ? -1 : 0) * (o.ascending ? 1 : -1);
  });
}

export async function getResource(key: ResourceKey, id: string): Promise<Row | null> {
  const r = await repo();
  if (r) return r.getResource(key, id);
  return demoRows(key).find((x) => x.id === id) ?? null;
}

export async function saveResource(key: ResourceKey, id: string | null, values: Record<string, unknown>): Promise<string> {
  const r = await repo();
  if (r) return r.saveResource(key, id, values);
  const rows = demoRows(key);
  if ("slug" in values && rows.some((x) => x.slug === values.slug && x.id !== id)) {
    throw new Error("Вече има запис с този адрес (slug). Смени го.");
  }
  if (id) {
    const row = rows.find((x) => x.id === id);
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

export async function deleteResource(key: ResourceKey, id: string): Promise<void> {
  const r = await repo();
  if (r) return r.deleteResource(key, id);
  if (key === "breweries" && demoStore().beers.some((b) => b.brewery_id === id)) {
    throw new Error("Записът се използва другаде (напр. пивоварна с бири) и не може да бъде изтрит.");
  }
  const rows = demoRows(key);
  const i = rows.findIndex((x) => x.id === id);
  if (i >= 0) {
    const [gone] = rows.splice(i, 1);
    await audit(RESOURCES[key].table, id, gone, null);
  }
}

/** Uploads a file to Supabase Storage and returns its public URL (data URL in demo mode). */
export async function uploadMedia(folder: string, file: File): Promise<string> {
  checkMediaFile(file);
  const r = await repo();
  if (r) return r.uploadMedia(folder, file);
  if (file.size > 2 * 1024 * 1024) throw new Error("В демо режим файловете са до 2 MB.");
  const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  return `data:${file.type};base64,${b64}`;
}

// --- Requests ---------------------------------------------------------------

export async function listReservations(): Promise<Reservation[]> {
  const r = await repo();
  if (r) return r.listReservations();
  return [...demoStore().reservations].sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));
}

export async function setReservationStatus(id: string, status: Reservation["status"]) {
  const r = await repo();
  if (r) return r.setReservationStatus(id, status);
  const x = demoStore().reservations.find((y) => y.id === id);
  if (x) {
    const before = { ...x };
    x.status = status;
    await audit("reservations", id, before, x);
  }
}

export async function deleteReservation(id: string) {
  const r = await repo();
  if (r) return r.deleteReservation(id);
  const s = demoStore();
  const gone = s.reservations.find((x) => x.id === id);
  s.reservations = s.reservations.filter((x) => x.id !== id);
  if (gone) await audit("reservations", id, gone, null);
}

export async function listKegRequests(): Promise<KegRequest[]> {
  const r = await repo();
  if (r) return r.listKegRequests();
  return [...demoStore().kegRequests].sort((a, b) => a.event_date.localeCompare(b.event_date));
}

export async function setKegRequestStatus(id: string, status: KegRequest["status"]) {
  const r = await repo();
  if (r) return r.setKegRequestStatus(id, status);
  const x = demoStore().kegRequests.find((y) => y.id === id);
  if (x && isKegClosed(x.status)) throw new Error("Затворената заявка не може да се променя.");
  if (x) {
    const before = { ...x };
    x.status = status;
    await audit("keg_requests", id, before, x);
  }
}

export async function listMessages(): Promise<ContactMessage[]> {
  const r = await repo();
  if (r) return r.listMessages();
  return [...demoStore().messages];
}

export async function setMessageHandled(id: string, handled: boolean) {
  const r = await repo();
  if (r) return r.setMessageHandled(id, handled);
  const m = demoStore().messages.find((x) => x.id === id);
  if (m) {
    const before = { ...m };
    m.handled = handled;
    await audit("contact_messages", id, before, m);
  }
}

// --- Users ------------------------------------------------------------------

export async function listUsers(): Promise<AdminUser[]> {
  const r = await repo();
  if (r) return r.listUsers();
  return demoStore().users.map(({ id, email, full_name, phone, role, created_at }) => ({ id, email, full_name, phone, role, created_at }));
}

export async function setUserRole(actorId: string, id: string, role: Role) {
  if (actorId === id && role !== "admin") throw new Error("Не можеш да махнеш собствените си админ права.");
  const r = await repo();
  if (r) return r.setUserRole(id, role);
  const u = demoStore().users.find((x) => x.id === id);
  if (u) {
    const before = { role: u.role };
    u.role = role;
    await audit("profiles", id, before, { role });
  }
}

// --- Settings ---------------------------------------------------------------

export async function saveSettings(values: Partial<Settings>) {
  const r = await repo();
  if (r) return r.saveSettings(values);
  const before = { ...demoStore().settings };
  Object.assign(demoStore().settings, values);
  await audit("settings", "1", before, demoStore().settings);
}

// --- Dashboard --------------------------------------------------------------

export async function dashboardCounts(today: string) {
  const [reservations, kegs, messages] = await Promise.all([listReservations(), listKegRequests(), listMessages()]);
  return summarize(reservations, kegs, messages, today);
}
