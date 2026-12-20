"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EXPIRED_MESSAGE } from "@/lib/security/session-rules";
import { withBasePath } from "@/lib/base-path";
import { currentBrowserUser, safeNext } from "@/lib/static/browser-client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginForm } from "@/components/forms/auth-forms";
import { hasLinkError } from "./use-browser-user";

/** Static demo version of the login page body: query string and session are read in the browser. */
export function StaticLogin() {
  const [state, setState] = useState<{ next: string; linkError: boolean; reason?: string | null } | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const next = safeNext(sp.get("next"), "");
    let alive = true;
    currentBrowserUser()
      .then((u) => {
        if (!alive) return;
        if (u?.pending) window.location.replace(withBasePath(`/login/2fa/?next=${encodeURIComponent(next)}`));
        else if (u) window.location.replace(withBasePath(next || (u.role === "client" ? "/account/" : "/admin/")));
        else setState({ next, linkError: sp.get("error") === "link" || hasLinkError(), reason: sp.get("reason") });
      })
      .catch(() => alive && setState({ next, linkError: false }));
    return () => {
      alive = false;
    };
  }, []);

  if (!state) return <p className="text-muted">Зареждаме…</p>;
  return (
    <>
      {(state.reason === "idle" || state.reason === "absolute") && (
        <p role="status" className="mb-5 rounded-2xl bg-accent/15 px-5 py-4 text-sm font-bold">
          {EXPIRED_MESSAGE[state.reason]}
        </p>
      )}
      {state.linkError && (
        <p role="alert" className="mb-5 rounded-2xl bg-hot/15 px-5 py-4 text-sm font-bold text-hot">
          Линкът е невалиден или изтекъл. Опитай отново.
        </p>
      )}
      <LoginForm next={state.next} demo={!isSupabaseConfigured} />
      <p className="mt-6 text-center text-sm text-muted">
        Нямаш профил?{" "}
        <Link href="/register" className="font-bold text-accent-text hover:underline">
          Регистрирай се
        </Link>
      </p>
    </>
  );
}
