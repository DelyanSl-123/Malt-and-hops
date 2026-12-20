import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { demoStore } from "./demo-store";
import { demoMfaEnabled, getDemoSession } from "./demo-security";
import { serverClient } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/config";
import { sessionStatus } from "./security/supabase-mfa";
import { can, isStaffRole, type Area, type Role } from "./roles";

export const DEMO_COOKIE = "demo-user";

export type CurrentUser = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: Role;
  /** An authenticator app is set up. */
  mfaEnabled: boolean;
};

export type SessionInfo =
  | { kind: "none" }
  /** The session ended (30 minutes idle or 8 hours); the visitor has to sign in again. */
  | { kind: "expired"; reason: "idle" | "absolute" }
  /** Password is right, the code from the authenticator app is still missing. */
  | { kind: "pending"; user: CurrentUser }
  | { kind: "signed-in"; user: CurrentUser };

/** The visitor's session, read once per request. Call inside <Suspense> (reads cookies). */
export const getSession = cache(async (): Promise<SessionInfo> => {
  await connection();
  if (!isSupabaseConfigured) {
    const token = (await cookies()).get(DEMO_COOKIE)?.value;
    const found = getDemoSession(token);
    if (!found) return { kind: "none" };
    if (found.state !== "active") return { kind: "expired", reason: found.state === "idle_expired" ? "idle" : "absolute" };
    const u = demoStore().users.find((x) => x.id === found.session.userId);
    if (!u) return { kind: "none" };
    const user: CurrentUser = { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, role: u.role, mfaEnabled: demoMfaEnabled(u.id) };
    return user.mfaEnabled && found.session.aal < 2 ? { kind: "pending", user } : { kind: "signed-in", user };
  }

  const db = await serverClient();
  if (!db) return { kind: "none" };
  const {
    data: { user: authUser },
  } = await db.auth.getUser();
  if (!authUser) return { kind: "none" };
  const [{ data: profile }, { data: aal }, session] = await Promise.all([
    db.from("profiles").select("full_name, phone, role").eq("id", authUser.id).maybeSingle(),
    db.auth.mfa.getAuthenticatorAssuranceLevel(),
    sessionStatus(db, false),
  ]);
  if (session.state === "idle_expired" || session.state === "absolute_expired") {
    await db.auth.signOut({ scope: "local" });
    return { kind: "expired", reason: session.state === "idle_expired" ? "idle" : "absolute" };
  }
  const mfaEnabled = (authUser.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified");
  const user: CurrentUser = {
    id: authUser.id,
    email: authUser.email ?? "",
    full_name: profile?.full_name ?? "",
    phone: profile?.phone ?? "",
    role: (profile?.role as Role) ?? "client",
    mfaEnabled,
  };
  return mfaEnabled && aal?.currentLevel !== "aal2" ? { kind: "pending", user } : { kind: "signed-in", user };
});

/** The fully signed-in user (password and, if set up, the code), or null. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const s = await getSession();
  return s.kind === "signed-in" ? s.user : null;
});

function loginUrl(next: string, s: SessionInfo): string {
  const reason = s.kind === "expired" ? `&reason=${s.reason}` : "";
  return `/login?next=${encodeURIComponent(next)}${reason}`;
}

/**
 * For pages: guests go to the login page, a missing code goes to the code step, staff without
 * two-factor sign-in go to set it up (required for them), staff without access to this area
 * see the "no access" page.
 */
export async function requireArea(area: Area, next: string): Promise<CurrentUser> {
  const s = await getSession();
  if (s.kind === "pending") redirect(`/login/2fa?next=${encodeURIComponent(next)}`);
  if (s.kind !== "signed-in") redirect(loginUrl(next, s));
  const user = s.user;
  if (!can(user.role, area)) redirect(user.role === "client" ? "/account" : "/admin/no-access");
  if (isStaffRole(user.role) && !user.mfaEnabled) redirect("/account/security?required=1");
  return user;
}

export async function requireUser(next: string): Promise<CurrentUser> {
  const s = await getSession();
  if (s.kind === "pending") redirect(`/login/2fa?next=${encodeURIComponent(next)}`);
  if (s.kind !== "signed-in") redirect(loginUrl(next, s));
  return s.user;
}

/** For server actions: returns the user or throws, so a forged request cannot reach the data layer. */
export async function assertArea(area: Area): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, area) || (isStaffRole(user.role) && !user.mfaEnabled)) {
    throw new Error("Нямаш права за това действие.");
  }
  return user;
}

/** Only allow local redirects after login. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

/** Where a fully signed-in user goes after login. Staff without 2FA must set it up first. */
export function homeFor(user: Pick<CurrentUser, "role" | "mfaEnabled">): string {
  if (!isStaffRole(user.role)) return "/account";
  return user.mfaEnabled ? "/admin" : "/account/security?required=1";
}
