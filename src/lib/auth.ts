import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { demoStore } from "./demo-store";
import { serverClient } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/config";
import { can, type Area, type Role } from "./roles";

export const DEMO_COOKIE = "demo-user";

export type CurrentUser = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: Role;
};

/** The signed-in user with their role, or null. Reads the session, so call it inside <Suspense>. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Session-dependent: always render at request time (also lets callers read the current time).
  await connection();
  if (!isSupabaseConfigured) {
    const id = (await cookies()).get(DEMO_COOKIE)?.value;
    const u = id ? demoStore().users.find((x) => x.id === id) : undefined;
    return u ? { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, role: u.role } : null;
  }
  const db = await serverClient();
  if (!db) return null;
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data: profile } = await db.from("profiles").select("full_name, phone, role").eq("id", user.id).maybeSingle();
  return {
    id: user.id,
    email: user.email ?? "",
    full_name: profile?.full_name ?? "",
    phone: profile?.phone ?? "",
    role: (profile?.role as Role) ?? "client",
  };
});

/**
 * For pages: guests go to the login page, clients go to their account,
 * staff without access to this area see the "no access" page.
 */
export async function requireArea(area: Area, next: string): Promise<CurrentUser> {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!can(user.role, area)) redirect(user.role === "client" ? "/account" : "/admin/no-access");
  return user;
}

export async function requireUser(next: string): Promise<CurrentUser> {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** For server actions: returns the user or throws, so a forged request cannot reach the data layer. */
export async function assertArea(area: Area): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, area)) throw new Error("Нямаш права за това действие.");
  return user;
}

/** Only allow local redirects after login. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
