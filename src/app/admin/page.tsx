import Link from "next/link";
import { CalendarDays, Mail, UtensilsCrossed, Users, Wine } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { dashboardCounts } from "@/lib/admin/repo";
import { getUpcomingEvents } from "@/lib/data";
import { formatDateLong, formatEventDate, guestsLabel, sofiaParts } from "@/lib/format";
import { sofiaToday } from "@/lib/validation";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/site/status-badge";

export default async function DashboardPage() {
  const user = await requireArea("dashboard", "/admin");
  const today = sofiaToday();
  const [c, events] = await Promise.all([dashboardCounts(today), getUpcomingEvents()]);
  const cards = [
    { href: "/admin/reservations", label: "Нови резервации", value: c.newReservations, icon: UtensilsCrossed },
    { href: "/admin/reservations", label: "Гости днес", value: c.guestsToday, icon: Users },
    { href: "/admin/keg-requests", label: "Нови заявки за кегове", value: c.newKegRequests, icon: Wine },
    { href: "/admin/messages", label: "Непрочетени съобщения", value: c.unreadMessages, icon: Mail },
  ];
  return (
    <>
      <AdminPageHeader title={`Здрасти, ${user.full_name.split(" ")[0] || "колега"}`} description={formatDateLong(today)} />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <li key={card.label}>
            <Link href={card.href} className="flex items-center gap-4 rounded-2xl bg-surface p-5 transition hover:bg-surface-2">
              <span className="grid size-12 place-items-center rounded-xl bg-accent text-on-accent">
                <card.icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-display text-3xl font-black">{card.value}</span>
                <span className="text-sm text-muted">{card.label}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl bg-surface p-5 md:p-6">
          <h2 className="heading text-xl">Резервации днес</h2>
          {c.reservationsToday.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Няма резервации за днес.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {c.reservationsToday.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>
                    <strong>{r.time}</strong> · {r.name} · {guestsLabel(r.guests)}
                  </span>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl bg-surface p-5 md:p-6">
          <h2 className="heading text-xl">Предстоящи кегове</h2>
          {c.upcomingKegs.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Няма предстоящи доставки.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {c.upcomingKegs.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>
                    <strong>{formatDateLong(k.event_date)}</strong> · {k.name} · {k.quantity} бр.
                  </span>
                  <StatusBadge status={k.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl bg-surface p-5 md:p-6 xl:col-span-2">
          <h2 className="heading flex items-center gap-2 text-xl">
            <CalendarDays className="size-5 text-accent" aria-hidden /> Следващи събития
          </h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {events.slice(0, 3).map((e) => (
              <li key={e.id} className="rounded-xl bg-surface-2 p-4 text-sm">
                <p className="font-bold">{e.title}</p>
                <p className="text-muted">
                  {formatEventDate(e.starts_at)} · {sofiaParts(e.starts_at).time}
                  {e.seats_left != null && ` · ${e.seats_left} места`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
