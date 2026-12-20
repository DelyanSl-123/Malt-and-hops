"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sessionPing } from "@/lib/actions/security";
import { signOut } from "@/lib/actions/auth";
import { withBasePath } from "@/lib/base-path";
import { SESSION, type SessionState } from "@/lib/security/session-rules";
import { buttonClass } from "@/components/ui/button";

const CHANNEL = "malt-session";
type Message = { type: "touch"; deadline: number } | { type: "expired"; reason: "idle" | "absolute" } | { type: "signed-out" };

/** Activity that counts: a click, a tap or a key. Mouse moves and background refreshes do not. */
const ACTIVITY = ["pointerdown", "keydown"] as const;

/**
 * Follows the 30-minute idle / 8-hour session limits that the server enforces:
 * extends the session on real activity (at most once a minute), warns 2 minutes before
 * the sign-out, and keeps every open tab in step (BroadcastChannel). The deadline always
 * comes from the server, because timers in sleeping tabs and phones are unreliable.
 */
export function SessionWatcher() {
  const [active, setActive] = useState(false);
  const [warning, setWarning] = useState<null | "idle" | "absolute" | "dismissed">(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const deadline = useRef(0);
  const lastTouch = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);
  const stayButton = useRef<HTMLButtonElement>(null);

  const leave = useCallback((reason: "idle" | "absolute") => {
    const here = window.location.pathname.replace(withBasePath("/"), "/");
    window.location.assign(withBasePath(`/login/?reason=${reason}&next=${encodeURIComponent(here)}`));
  }, []);

  const apply = useCallback(
    (r: { state: SessionState; remainingMs: number }, broadcast: boolean) => {
      if (r.state === "none") {
        // Signed out elsewhere (another tab or device).
        if (deadline.current) window.location.assign(withBasePath("/login/"));
        setActive(false);
        return;
      }
      if (r.state !== "active") {
        const reason = r.state === "absolute_expired" ? "absolute" : "idle";
        channel.current?.postMessage({ type: "expired", reason } satisfies Message);
        leave(reason);
        return;
      }
      deadline.current = Date.now() + r.remainingMs;
      setActive(true);
      if (broadcast) channel.current?.postMessage({ type: "touch", deadline: deadline.current } satisfies Message);
    },
    [leave],
  );

  const touch = useCallback(async () => {
    lastTouch.current = Date.now();
    const r = await sessionPing(true);
    apply(r, true);
    // Still close to the end right after activity: that is the 8-hour limit, which nothing extends.
    if (r.state === "active") setWarning(r.remainingMs <= SESSION.warnBeforeMs ? "absolute" : null);
  }, [apply]);

  // First look: is anyone signed in?
  useEffect(() => {
    sessionPing(false).then((r) => apply(r, false));
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    channel.current = ch;
    ch.onmessage = (e: MessageEvent<Message>) => {
      if (e.data.type === "touch") {
        deadline.current = e.data.deadline;
        setWarning(null);
      } else if (e.data.type === "expired") leave(e.data.reason);
      else window.location.assign(withBasePath("/login/"));
    };
    return () => ch.close();
  }, [apply, leave]);

  // Real activity extends the session, at most once a minute (not while the warning is open).
  useEffect(() => {
    if (!active) return;
    const onActivity = () => {
      if (warning) return;
      if (Date.now() - lastTouch.current >= SESSION.touchEveryMs) void touch();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") sessionPing(false).then((r) => apply(r, false));
    };
    for (const ev of ACTIVITY) window.addEventListener(ev, onActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      for (const ev of ACTIVITY) window.removeEventListener(ev, onActivity);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, warning, touch, apply]);

  // Clock: show the warning 2 minutes before, ask the server at the deadline.
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      const left = deadline.current - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(left / 1000)));
      if (left <= 0) {
        sessionPing(false).then((r) => apply(r, false));
      } else if (left <= SESSION.warnBeforeMs) {
        setWarning((w) => w ?? "idle");
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [active, apply]);

  useEffect(() => {
    if (warning === "idle") stayButton.current?.focus();
  }, [warning]);

  if (!active || !warning || warning === "dismissed") return null;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="session-warning-title"
        aria-describedby="session-warning-text"
        className="w-full max-w-sm rounded-[var(--radius-card)] bg-surface p-6 text-fg shadow-2xl"
      >
        <h2 id="session-warning-title" className="heading text-xl">
          {warning === "idle" ? "Ще излезете след 2 минути. Оставате ли?" : "Сесията скоро приключва"}
        </h2>
        <p id="session-warning-text" className="mt-2 text-muted">
          {warning === "idle"
            ? `Няма действие от почти 30 минути. Остават ${minutes}:${seconds}.`
            : `От влизането минаха почти 8 часа. След ${minutes}:${seconds} ще трябва да влезете отново. Запазете работата си.`}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {warning === "idle" && (
            <button ref={stayButton} type="button" onClick={() => void touch()} className={buttonClass("primary", "md")}>
              Оставам
            </button>
          )}
          <form
            action={async () => {
              channel.current?.postMessage({ type: "signed-out" } satisfies Message);
              await signOut();
            }}
          >
            <button type="submit" className={buttonClass("outline", "md")}>
              Изход
            </button>
          </form>
          {warning === "absolute" && (
            <button type="button" onClick={() => setWarning("dismissed")} className={buttonClass("ghost", "md")}>
              Разбрах
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
