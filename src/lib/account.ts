import "server-only";
import { demoStore } from "./demo-store";
import { serverClient } from "./supabase/server";
import type { KegPackage, KegRequest, Reservation } from "./types";

export async function getMyReservations(userId: string): Promise<Reservation[]> {
  const db = await serverClient();
  if (!db) return demoStore().reservations.filter((r) => r.user_id === userId).sort((a, b) => b.date.localeCompare(a.date));
  const { data } = await db.from("reservations").select("*").eq("user_id", userId).order("date", { ascending: false }).limit(50);
  return (data as Reservation[]) ?? [];
}

export async function getMyKegRequests(userId: string): Promise<(KegRequest & { package: Pick<KegPackage, "name" | "volume_l"> | null })[]> {
  const db = await serverClient();
  if (!db) {
    const store = demoStore();
    return store.kegRequests
      .filter((k) => k.user_id === userId)
      .map((k) => {
        const p = store.kegPackages.find((x) => x.id === k.package_id);
        return { ...k, package: p ? { name: p.name, volume_l: p.volume_l } : null };
      });
  }
  const { data } = await db
    .from("keg_requests")
    .select("*, package:keg_packages(name, volume_l)")
    .eq("user_id", userId)
    .order("event_date", { ascending: false })
    .limit(50);
  return (data as (KegRequest & { package: Pick<KegPackage, "name" | "volume_l"> | null })[]) ?? [];
}
