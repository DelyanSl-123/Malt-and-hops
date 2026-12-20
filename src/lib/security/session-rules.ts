// Session limits (web-auth-security): signed out after 30 minutes without activity, and in any
// case 8 hours after sign-in. With Supabase the database enforces them (session_status());
// in demo mode src/lib/demo-sessions.ts does. The browser only warns and follows.

export const SESSION = {
  idleMs: 30 * 60 * 1000,
  absoluteMs: 8 * 60 * 60 * 1000,
  /** Activity extends the session at most once a minute. */
  touchEveryMs: 60 * 1000,
  /** The "are you still there?" dialog shows this long before the idle sign-out. */
  warnBeforeMs: 2 * 60 * 1000,
};

export type SessionState = "active" | "idle_expired" | "absolute_expired" | "none";

export type SessionRow = { createdAt: number; lastSeenAt: number };

export function sessionState(s: SessionRow, now = Date.now()): Exclude<SessionState, "none"> {
  if (now - s.createdAt >= SESSION.absoluteMs) return "absolute_expired";
  if (now - s.lastSeenAt >= SESSION.idleMs) return "idle_expired";
  return "active";
}

export function shouldTouch(s: SessionRow, now = Date.now()): boolean {
  return now - s.lastSeenAt >= SESSION.touchEveryMs;
}

export function sessionRemainingMs(s: SessionRow, now = Date.now()): number {
  return Math.max(0, Math.min(s.lastSeenAt + SESSION.idleMs, s.createdAt + SESSION.absoluteMs) - now);
}

export const EXPIRED_MESSAGE: Record<"idle" | "absolute", string> = {
  idle: "Сесията изтече след 30 минути неактивност. Влез отново.",
  absolute: "Сесията изтече (8 часа след влизане). Влез отново.",
};
