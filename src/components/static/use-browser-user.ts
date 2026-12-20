"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { currentBrowserUser, type BrowserUser } from "@/lib/static/browser-client";

/** True when Supabase sent the visitor back with an error (expired or already used e-mail link). */
export function hasLinkError(): boolean {
  return new URLSearchParams(window.location.hash.slice(1)).has("error");
}

/**
 * Static demo only: the signed-in user, read in the browser. Guests (and broken e-mail links)
 * are sent to the login page with `next`, like requireUser() does on the server.
 */
export function useRequiredBrowserUser(next: string): BrowserUser | null {
  const [user, setUser] = useState<BrowserUser | null>(null);
  useEffect(() => {
    let alive = true;
    const toLogin = (extra = "") => window.location.replace(withBasePath(`/login/?next=${encodeURIComponent(next)}${extra}`));
    if (hasLinkError()) {
      toLogin("&error=link");
      return;
    }
    currentBrowserUser()
      .then((u) => {
        if (!alive) return;
        if (u?.pending) window.location.replace(withBasePath(`/login/2fa/?next=${encodeURIComponent(next)}`));
        else if (u) setUser(u);
        else toLogin();
      })
      .catch(() => alive && toLogin());
    return () => {
      alive = false;
    };
  }, [next]);
  return user;
}
