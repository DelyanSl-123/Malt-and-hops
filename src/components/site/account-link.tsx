"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { whoAmI } from "@/lib/actions/public";
import { hasUnseen, type HeaderMe } from "@/lib/header-news";

const iconClass = "relative grid size-11 place-items-center rounded-full transition hover:bg-white/10";

/** Per user and browser: the statuses the client last saw in their profile. */
const seenKey = (userId: string) => `mh:seen-statuses:${userId}`;

function readSeen(userId: string): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(seenKey(userId));
    return raw ? (JSON.parse(raw) as Record<string, string>) : null;
  } catch {
    return null;
  }
}

function writeSeen(userId: string, mine: Record<string, string>) {
  try {
    localStorage.setItem(seenKey(userId), JSON.stringify(mine));
  } catch {
    // Private mode or full storage: the dot just stays until the next visit.
  }
}

/**
 * The dot appears only when there is something new to check:
 * staff and admins: new reservations, keg requests or unread messages in the panel;
 * clients: a status change on their own reservation or keg request since they last opened the profile.
 */
function hasNews(me: HeaderMe, onProfile: boolean): boolean {
  if (me.role !== "client") return me.pending > 0;
  const seen = readSeen(me.id);
  // On the profile page, or the first time on this browser: what is there now counts as seen.
  if (onProfile || !seen) {
    writeSeen(me.id, me.mine);
    return false;
  }
  return hasUnseen(me.mine, seen);
}

/** Header icon: login for guests, profile (or admin panel) when signed in. */
export function AccountLink() {
  const pathname = usePathname();
  const [state, setState] = useState<{ me: HeaderMe; news: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    const onProfile = /^\/account\/?$/.test(pathname);
    whoAmI()
      .then((me) => alive && setState(me ? { me, news: hasNews(me, onProfile) } : null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);

  const me = state?.me;
  const href = me ? (me.role === "client" ? "/account" : "/admin") : "/login";
  const label = me
    ? `Профил: ${me.name || "моят профил"}${state?.news ? " (има нещо ново)" : ""}`
    : "Вход / регистрация";
  return (
    <Link href={href} className={iconClass} aria-label={label} title={label}>
      <UserRound className="size-5" aria-hidden />
      {state?.news && (
        <span data-testid="account-news-dot" className="absolute right-2 top-2 size-2.5 rounded-full bg-accent ring-2 ring-header" aria-hidden />
      )}
    </Link>
  );
}
