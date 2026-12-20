import Link from "next/link";
import { ExternalLink, Home, LogOut, UserRound } from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AdminNav } from "@/components/admin/admin-nav";
import { LogoMark } from "@/components/site/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { NAV } from "@/components/site/nav";

type Badges = { newReservations: number; newKegRequests: number; unreadMessages: number };

/** Sidebar and frame of the admin panel. Used by the server layout and by the static demo's. */
export function AdminShellView({
  user,
  counts,
  children,
}: {
  user: { full_name: string; email: string; role: Role };
  counts: Badges | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-bg text-fg lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-line bg-section-alt p-4 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-5">
        <div className="mb-4 flex items-center justify-between gap-3 lg:mb-8">
          <Link href="/admin" className="flex items-center gap-3">
            <LogoMark size={48} />
            <span className="font-display text-sm font-black uppercase leading-tight">
              Малц &amp; Хмел
              <span className="block text-[10px] tracking-[0.15em] text-accent-text">Админ</span>
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href="/"
              className="grid size-10 place-items-center rounded-full hover:bg-surface-2 lg:hidden"
              aria-label="Към сайта"
              title="Към сайта"
            >
              <ExternalLink className="size-5" aria-hidden />
            </Link>
            <Link
              href="/account"
              className="grid size-10 place-items-center rounded-full hover:bg-surface-2 lg:hidden"
              aria-label="Моят профил"
              title="Моят профил"
            >
              <UserRound className="size-5" aria-hidden />
            </Link>
            <ThemeToggle className="grid size-10 place-items-center rounded-full hover:bg-surface-2" />
            <form action={signOut} className="lg:hidden">
              <button
                type="submit"
                className="grid size-10 place-items-center rounded-full hover:bg-surface-2"
                aria-label="Изход"
                title="Изход"
              >
                <LogOut className="size-5" aria-hidden />
              </button>
            </form>
          </div>
        </div>
        <AdminNav
          role={user.role}
          badges={{
            "/admin/reservations": counts?.newReservations,
            "/admin/keg-requests": counts?.newKegRequests,
            "/admin/messages": counts?.unreadMessages,
          }}
        />
        <SiteLinks />
        <div className="mt-6 hidden border-t border-line pt-5 text-sm lg:block">
          <p className="font-bold">{user.full_name || user.email}</p>
          <p className="text-xs text-muted">{ROLE_LABELS[user.role]}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Link href="/account" className="inline-flex items-center gap-2 text-muted hover:text-fg">
              <UserRound className="size-4" aria-hidden /> Моят профил
            </Link>
            <Link href="/" className="inline-flex items-center gap-2 text-muted hover:text-fg">
              <ExternalLink className="size-4" aria-hidden /> Към сайта
            </Link>
            <form action={signOut}>
              <button type="submit" className="inline-flex items-center gap-2 text-muted hover:text-fg">
                <LogOut className="size-4" aria-hidden /> Изход
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main id="main" className="min-w-0 p-4 md:p-8 lg:p-10">
        {!isSupabaseConfigured && (
          <p className="mb-6 rounded-xl border border-dashed border-accent/60 px-4 py-3 text-sm">
            <strong>Демо режим:</strong> няма връзка със Supabase. Промените се пазят в паметта на сървъра до рестарт.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}

/** Links to the public site's pages, so staff can check what guests see without leaving the panel. */
function SiteLinks() {
  const links = [{ href: "/", label: "Начало" }, ...NAV];
  return (
    <nav aria-label="Страници на сайта" className="mt-3 lg:mt-6 lg:border-t lg:border-line lg:pt-5">
      <p className="mb-2 hidden px-3 text-[11px] font-bold uppercase tracking-[0.15em] text-muted lg:block">Сайтът</p>
      <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        <li className="flex shrink-0 items-center pr-1 text-[11px] font-bold uppercase tracking-[0.15em] text-muted lg:hidden">Сайтът:</li>
        {links.map((l) => (
          <li key={l.href} className="shrink-0">
            <Link
              href={l.href}
              className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm text-muted transition hover:bg-surface-2 hover:text-fg"
            >
              {l.href === "/" && <Home className="size-4 shrink-0" aria-hidden />}
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
