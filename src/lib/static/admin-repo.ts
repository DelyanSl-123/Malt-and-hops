// The admin panel's data in the static GitHub Pages demo: the same queries as the server build
// (src/lib/admin/db-repo.ts), run in the browser with the signed-in user's session and the
// public key. Row Level Security decides what the user may read or change.
import { dbRepo } from "@/lib/admin/db-repo";
import { seedSettings } from "@/lib/seed";
import type { Settings } from "@/lib/types";
import { browserClient } from "@/lib/static/browser-client";

const CHANGED = "admin:changed";

export function adminRepo() {
  const db = browserClient();
  if (!db) throw new Error("Админ панелът има нужда от връзка със Supabase.");
  return {
    ...dbRepo(db),
    async getSettings(): Promise<Settings> {
      const { data, error } = await db.from("settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw new Error("Не успяхме да заредим настройките.");
      return { ...seedSettings, ...(data ?? {}) };
    },
  };
}

/** Tells the open admin pages (lists, sidebar counters) to load their data again. */
export function notifyAdminChanged() {
  window.dispatchEvent(new Event(CHANGED));
}

export function onAdminChanged(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}
