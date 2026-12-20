"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { whoAmI } from "@/lib/actions/public";

const iconClass = "relative grid size-11 place-items-center rounded-full transition hover:bg-white/10";

/** Header icon: login for guests, profile (or admin panel) when signed in. */
export function AccountLink() {
  const pathname = usePathname();
  const [me, setMe] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    let alive = true;
    whoAmI()
      .then((u) => alive && setMe(u))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);

  const href = me ? (me.role === "client" ? "/account" : "/admin") : "/login";
  const label = me ? `Профил: ${me.name || "моят профил"}` : "Вход / регистрация";
  return (
    <Link href={href} className={iconClass} aria-label={label} title={label}>
      <UserRound className="size-5" aria-hidden />
      {me && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-accent ring-2 ring-header" aria-hidden />}
    </Link>
  );
}
