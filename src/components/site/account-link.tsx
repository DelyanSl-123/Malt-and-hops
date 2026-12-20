"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { whoAmI } from "@/lib/actions/public";
import { isStaticDemo } from "@/lib/base-path";

const iconClass = "relative grid size-11 place-items-center rounded-full transition hover:bg-white/10";

export function AccountLink() {
  if (isStaticDemo) return <DemoAccountButton />;
  return <SignedInLink />;
}

/**
 * The static GitHub Pages demo has no server, so there is no login there. The icon still
 * shows (so the header looks like the real site) and explains where sign-in works.
 */
function DemoAccountButton() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="relative">
      <button
        type="button"
        className={iconClass}
        aria-label="Вход / регистрация"
        title="Вход / регистрация"
        aria-expanded={open}
        aria-controls="demo-account-note"
        onClick={() => setOpen((v) => !v)}
      >
        <UserRound className="size-5" aria-hidden />
      </button>
      {open && (
        <div
          id="demo-account-note"
          role="status"
          className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-surface p-4 text-sm leading-relaxed text-fg shadow-xl ring-1 ring-line"
        >
          <p className="font-bold">Вход и регистрация</p>
          <p className="mt-1 text-muted">
            В това демо няма сървър, затова входът е изключен. На истинския хостинг тук се влиза в профила или в
            админ панела.
          </p>
        </div>
      )}
    </div>
  );
}

function SignedInLink() {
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
