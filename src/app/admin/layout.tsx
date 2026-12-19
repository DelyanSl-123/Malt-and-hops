import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ExternalLink, LogOut } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { signOut } from "@/lib/actions/auth";
import { ROLE_LABELS, isStaffRole } from "@/lib/roles";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sofiaToday } from "@/lib/validation";
import { dashboardCounts } from "@/lib/admin/repo";
import { AdminNav } from "@/components/admin/admin-nav";
import { LogoMark } from "@/components/site/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";

export const metadata: Metadata = {
  title: { default: "Админ панел", template: "%s · Админ | Малц & Хмел" },
  robots: { index: false, follow: false },
};

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!isStaffRole(user.role)) redirect("/account");
  await connection();
  const counts = await dashboardCounts(sofiaToday());

  return (
    <div className="min-h-dvh bg-bg text-fg lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-line bg-section-alt p-4 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-5">
        <div className="mb-4 flex items-center justify-between gap-3 lg:mb-8">
          <Link href="/admin" className="flex items-center gap-3">
            <LogoMark size={40} />
            <span className="font-display text-sm font-black uppercase leading-tight">
              Малц &amp; Хмел
              <span className="block text-[10px] tracking-[0.15em] text-accent-text">Админ</span>
            </span>
          </Link>
          <ThemeToggle className="grid size-10 place-items-center rounded-full hover:bg-surface-2" />
        </div>
        <AdminNav
          role={user.role}
          badges={{
            "/admin/reservations": counts.newReservations,
            "/admin/keg-requests": counts.newKegRequests,
            "/admin/messages": counts.unreadMessages,
          }}
        />
        <div className="mt-6 hidden border-t border-line pt-5 text-sm lg:block">
          <p className="font-bold">{user.full_name || user.email}</p>
          <p className="text-xs text-muted">{ROLE_LABELS[user.role]}</p>
          <div className="mt-4 flex flex-col gap-2">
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

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-bg text-muted">Зареждаме…</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
