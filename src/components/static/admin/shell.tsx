"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { basePath, withBasePath } from "@/lib/base-path";
import { summarize } from "@/lib/admin/db-repo";
import { can, isStaffRole, type Area } from "@/lib/roles";
import { adminRepo } from "@/lib/static/admin-repo";
import { browserClient, type BrowserUser } from "@/lib/static/browser-client";
import { sofiaToday } from "@/lib/validation";
import { AdminShellView } from "@/components/admin/views/shell";
import { useRequiredBrowserUser } from "../use-browser-user";
import { useAdminData } from "./use-admin-data";

const UserContext = createContext<BrowserUser | null>(null);

/** The signed-in staff member (inside StaticAdminShell). */
export function useAdminUser(): BrowserUser {
  const user = useContext(UserContext);
  if (!user) throw new Error("useAdminUser outside StaticAdminShell");
  return user;
}

function currentPath() {
  if (typeof window === "undefined") return "/admin/";
  const path = window.location.pathname.slice(basePath.length) || "/admin/";
  return path + window.location.search;
}

async function loadCounts() {
  const r = adminRepo();
  const [reservations, kegs, messages] = await Promise.all([r.listReservations(), r.listKegRequests(), r.listMessages()]);
  return summarize(reservations, kegs, messages, sofiaToday());
}

function Frame({ user, children }: { user: BrowserUser; children: ReactNode }) {
  const { data } = useAdminData(loadCounts);
  return (
    <UserContext.Provider value={user}>
      <AdminShellView user={user} counts={data}>
        {children}
      </AdminShellView>
    </UserContext.Provider>
  );
}

/**
 * Static demo version of the admin layout: guests go to the login page, clients to their
 * profile, staff without the 2FA code to the code step or to setting up 2FA, like the
 * server layout. The data is read in the browser; RLS protects it.
 */
export function StaticAdminShell({ children }: { children: ReactNode }) {
  const user = useRequiredBrowserUser(currentPath());
  const staff = user && isStaffRole(user.role);
  // The database lets staff in only with the authenticator code (aal2), like requireArea().
  const [aal2, setAal2] = useState(false);
  useEffect(() => {
    if (!user) return;
    if (!staff) return window.location.replace(withBasePath("/account/"));
    if (user.pending) return window.location.replace(withBasePath(`/login/2fa/?next=${encodeURIComponent(currentPath())}`));
    let alive = true;
    browserClient()
      ?.auth.mfa.getAuthenticatorAssuranceLevel()
      .then(({ data }) => {
        if (!alive) return;
        if (data?.currentLevel === "aal2") setAal2(true);
        else window.location.replace(withBasePath("/account/security/?required=1"));
      });
    return () => {
      alive = false;
    };
  }, [user, staff]);
  if (!user || !staff || !aal2) return <div className="grid min-h-dvh place-items-center bg-bg text-muted">Зареждаме…</div>;
  return <Frame user={user}>{children}</Frame>;
}

/** Sends staff without access to this area to the "no access" page, like requireArea(). */
export function AdminArea({ area, children }: { area: Area; children: ReactNode }) {
  const user = useAdminUser();
  const allowed = can(user.role, area);
  useEffect(() => {
    if (!allowed) window.location.replace(withBasePath("/admin/no-access/"));
  }, [allowed]);
  return allowed ? children : null;
}
