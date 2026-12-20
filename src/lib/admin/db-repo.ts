// The admin panel's Supabase queries, shared by the server build (src/lib/admin/repo.ts,
// with the request's cookie session) and the static GitHub Pages demo
// (src/lib/static/admin-repo.ts, with the browser session). Both use the public key only:
// Row Level Security decides what the signed-in user may read or change.
import type { SupabaseClient } from "@supabase/supabase-js";
import { MEDIA_BUCKET } from "../supabase/config";
import type { BarEvent, ContactMessage, KegRequest, Reservation, Settings } from "../types";
import type { Role } from "../roles";
import { RESOURCES, type ResourceKey } from "./resources";

export type Row = Record<string, unknown> & { id: string };

export type AdminUser = { id: string; email: string; full_name: string; phone: string; role: Role; created_at: string };

export function fail(scope: string, error: { message: string; code?: string } | null): never {
  console.error(`[admin] ${scope}`, error);
  if (error?.code === "23505") throw new Error("Вече има запис с този адрес (slug). Смени го.");
  if (error?.code === "23503") throw new Error("Записът се използва другаде (напр. пивоварна с бири) и не може да бъде изтрит.");
  if (error?.code === "42501") throw new Error("Нямаш права за това действие.");
  throw new Error("Грешка при запис в базата. Опитай отново.");
}

/** Checks an upload before it is sent anywhere. Throws with a message for the form. */
export function checkMediaFile(file: File) {
  const ok = /^(image\/(jpeg|png|webp|avif)|video\/(mp4|webm))$/.test(file.type);
  if (!ok) throw new Error("Позволени са JPG, PNG, WebP, AVIF, MP4 и WebM.");
  const limit = file.type.startsWith("video/") ? 50 : 10;
  if (file.size > limit * 1024 * 1024) throw new Error(`Файлът е над ${limit} MB.`);
}

export function dbRepo(db: SupabaseClient) {
  return {
    async listResource(key: ResourceKey): Promise<Row[]> {
      const cfg = RESOURCES[key];
      let q = db.from(cfg.table).select("*");
      for (const o of cfg.order) q = q.order(o.column, { ascending: o.ascending });
      const { data, error } = await q.limit(500);
      if (error) fail(`list ${key}`, error);
      return (data as Row[]) ?? [];
    },

    async getResource(key: ResourceKey, id: string): Promise<Row | null> {
      const { data, error } = await db.from(RESOURCES[key].table).select("*").eq("id", id).maybeSingle();
      if (error) fail(`get ${key}`, error);
      return (data as Row) ?? null;
    },

    async saveResource(key: ResourceKey, id: string | null, values: Record<string, unknown>): Promise<string> {
      const table = RESOURCES[key].table;
      if (id) {
        const { error } = await db.from(table).update(values).eq("id", id);
        if (error) fail(`update ${key}`, error);
        return id;
      }
      const { data, error } = await db.from(table).insert(values).select("id").single();
      if (error) fail(`insert ${key}`, error);
      return (data as { id: string }).id;
    },

    async deleteResource(key: ResourceKey, id: string): Promise<void> {
      const { error } = await db.from(RESOURCES[key].table).delete().eq("id", id);
      if (error) fail(`delete ${key}`, error);
    },

    /** Uploads a checked file (see checkMediaFile) to Supabase Storage and returns its public URL. */
    async uploadMedia(folder: string, file: File): Promise<string> {
      // Extension from the checked MIME type, not from the client's file name.
      const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
      const path = `${folder}/${crypto.randomUUID()}.${ext}`;
      const { error } = await db.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) fail("upload", error as { message: string });
      return db.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
    },

    async listReservations(): Promise<Reservation[]> {
      const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const { data, error } = await db.from("reservations").select("*").gte("date", since).order("date", { ascending: true }).order("time").limit(500);
      if (error) fail("reservations", error);
      return (data as Reservation[]) ?? [];
    },

    async setReservationStatus(id: string, status: Reservation["status"]) {
      const { error } = await db.from("reservations").update({ status }).eq("id", id);
      if (error) fail("reservation status", error);
    },

    async deleteReservation(id: string) {
      const { error } = await db.from("reservations").delete().eq("id", id);
      if (error) fail("reservation delete", error);
    },

    async listKegRequests(): Promise<KegRequest[]> {
      const { data, error } = await db.from("keg_requests").select("*").order("event_date", { ascending: true }).limit(500);
      if (error) fail("keg requests", error);
      return (data as KegRequest[]) ?? [];
    },

    async setKegRequestStatus(id: string, status: KegRequest["status"]) {
      // Closed requests are final; the database trigger keg_requests_closed_guard enforces it too.
      const { error } = await db.from("keg_requests").update({ status }).eq("id", id).in("status", ["new", "confirmed"]);
      if (error) fail("keg status", error);
    },

    async listMessages(): Promise<ContactMessage[]> {
      const { data, error } = await db.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(300);
      if (error) fail("messages", error);
      return (data as ContactMessage[]) ?? [];
    },

    async setMessageHandled(id: string, handled: boolean) {
      const { error } = await db.from("contact_messages").update({ handled }).eq("id", id);
      if (error) fail("message", error);
    },

    async listUsers(): Promise<AdminUser[]> {
      const { data, error } = await db.rpc("admin_list_users");
      if (error) fail("users", error);
      return (data as AdminUser[]) ?? [];
    },

    async setUserRole(id: string, role: Role) {
      const { error } = await db.rpc("set_user_role", { target: id, new_role: role });
      if (error) fail("role", error);
    },

    async saveSettings(values: Partial<Settings>) {
      const { error } = await db.from("settings").update({ ...values, updated_at: new Date().toISOString() }).eq("id", 1);
      if (error) fail("settings", error);
    },

    /** Published events from 6 hours ago on, like getUpcomingEvents() in src/lib/data.ts. */
    async listUpcomingEvents(): Promise<BarEvent[]> {
      const since = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
      const { data, error } = await db.from("events").select("*").eq("published", true).gte("starts_at", since).order("starts_at").limit(60);
      if (error) fail("events", error);
      return (data as BarEvent[]) ?? [];
    },
  };
}

/** The dashboard numbers, from the lists above. */
export function summarize(reservations: Reservation[], kegs: KegRequest[], messages: ContactMessage[], today: string) {
  return {
    reservationsToday: reservations.filter((r) => r.date === today && r.status !== "cancelled"),
    newReservations: reservations.filter((r) => r.status === "new" && r.date >= today).length,
    guestsToday: reservations.filter((r) => r.date === today && r.status !== "cancelled").reduce((n, r) => n + r.guests, 0),
    newKegRequests: kegs.filter((k) => k.status === "new").length,
    upcomingKegs: kegs.filter((k) => k.event_date >= today && ["new", "confirmed"].includes(k.status)).slice(0, 5),
    unreadMessages: messages.filter((m) => !m.handled).length,
  };
}

export type DashboardCounts = ReturnType<typeof summarize>;
