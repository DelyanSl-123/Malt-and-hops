import Link from "next/link";
import { CalendarDays, Clock, LayoutDashboard, LogOut, ShieldCheck, Users } from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { formatDateLong, guestsLabel } from "@/lib/format";
import { ROLE_LABELS, isStaffRole, type Role } from "@/lib/roles";
import type { KegPackage, KegRequest, Reservation } from "@/lib/types";
import { ProfileForm } from "@/components/forms/auth-forms";
import { StatusBadge } from "@/components/site/status-badge";
import { CancelReservationButton } from "@/components/site/cancel-reservation";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { KEG_STATUS_HINTS, kegCancellable } from "@/lib/keg-status";

export type AccountUser = { email: string; full_name: string; phone: string; role: Role };
export type AccountKegRequest = KegRequest & { package: Pick<KegPackage, "name" | "volume_l"> | null };

/**
 * The client profile: reservations, keg requests and contact details. Rendered by the
 * server page (src/app/(site)/account/page.tsx) and by the static demo's browser page.
 */
export function AccountView({
  user,
  reservations,
  kegs,
  today,
  onChanged,
}: {
  user: AccountUser;
  reservations: Reservation[];
  kegs: AccountKegRequest[];
  today: string;
  /** Called after the visitor cancels a reservation (static demo: reload the list). */
  onChanged?: () => void;
}) {
  const upcoming = reservations.filter((r) => r.date >= today);
  const past = reservations.filter((r) => r.date < today);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow mb-3">{ROLE_LABELS[user.role]}</p>
          <h1 className="display-l">Здрасти, {user.full_name.split(" ")[0] || "приятел"}!</h1>
          <p className="mt-2 text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {isStaffRole(user.role) && (
            <Link href="/admin" className={buttonClass("primary", "md")}>
              <LayoutDashboard className="size-4" aria-hidden /> Админ панел
            </Link>
          )}
          <form action={signOut}>
            <button type="submit" className={buttonClass("outline", "md")}>
              <LogOut className="size-4" aria-hidden /> Изход
            </button>
          </form>
        </div>
      </div>

      <section className="mt-12" aria-labelledby="my-res">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="my-res" className="heading text-2xl">
            Моите резервации
          </h2>
          <LinkButton href="/reservations" size="sm" arrow>
            Нова резервация
          </LinkButton>
        </div>
        {upcoming.length === 0 ? (
          <p className="mt-4 rounded-[var(--radius-card)] bg-surface p-6 text-muted">Нямаш предстоящи резервации.</p>
        ) : (
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {upcoming.map((r) => (
              <li key={r.id} className="rounded-[var(--radius-card)] bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="heading flex items-center gap-2 text-lg">
                    <CalendarDays className="size-5 text-accent" aria-hidden /> {formatDateLong(r.date)}
                  </p>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted">
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-4" aria-hidden /> {r.time}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users className="size-4" aria-hidden /> {guestsLabel(r.guests)}
                  </span>
                </p>
                {r.note && <p className="mt-2 text-sm text-muted">„{r.note}“</p>}
                {r.status !== "cancelled" && (
                  <div className="mt-3">
                    <CancelReservationButton id={r.id} onDone={onChanged} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {past.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-bold text-muted">Минали ({past.length})</summary>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {past.map((r) => (
                <li key={r.id}>
                  {formatDateLong(r.date)}, {r.time} · {guestsLabel(r.guests)} · <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="mt-12" aria-labelledby="my-kegs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="my-kegs" className="heading text-2xl">
            Заявки за кегове
          </h2>
          <LinkButton href="/kegs#zayavka" size="sm" variant="outline" arrow>
            Наеми кег
          </LinkButton>
        </div>
        {kegs.length === 0 ? (
          <p className="mt-4 rounded-[var(--radius-card)] bg-surface p-6 text-muted">Още нямаш заявки за кег.</p>
        ) : (
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {kegs.map((k) => (
              <li key={k.id} className="rounded-[var(--radius-card)] bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="heading text-lg">
                    {k.quantity} × {k.package ? `${k.package.name} ${k.package.volume_l} л` : "кег"}
                  </p>
                  <StatusBadge status={k.status} />
                </div>
                <p className="mt-2 text-sm text-muted">
                  За {formatDateLong(k.event_date)}
                  {k.delivery ? ` · доставка: ${k.address}` : " · взимане от бара"}
                </p>
                {k.beer_preference && <p className="mt-1 text-sm text-muted">Бира: {k.beer_preference}</p>}
                <p className="mt-3 text-sm">{KEG_STATUS_HINTS[k.status]}</p>
                {kegCancellable(k, today) && (
                  <div className="mt-3">
                    <CancelReservationButton id={k.id} kind="keg" onDone={onChanged} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12 max-w-2xl" aria-labelledby="my-profile">
        <h2 id="my-profile" className="heading text-2xl">
          Данни
        </h2>
        <p className="mt-2 text-sm text-muted">С тях попълваме формите за резервация и кегове.</p>
        <div className="mt-5">
          <ProfileForm fullName={user.full_name} phone={user.phone} />
        </div>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold">
          <Link href="/account/password" className="text-accent-text hover:underline">
            Смени паролата
          </Link>
          <Link href="/account/security" className="inline-flex items-center gap-1.5 text-accent-text hover:underline">
            <ShieldCheck className="size-4" aria-hidden /> Сигурност и двуфакторен вход
          </Link>
        </div>
      </section>
    </>
  );
}
