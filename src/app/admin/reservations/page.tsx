import { requireArea } from "@/lib/auth";
import { canDelete } from "@/lib/roles";
import { listReservations } from "@/lib/admin/repo";
import { deleteReservationAction, setReservationStatusAction } from "@/lib/actions/admin";
import { formatDateLong } from "@/lib/format";
import { getUpcomingEvents } from "@/lib/data";
import { sofiaToday } from "@/lib/validation";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatusSelect } from "@/components/admin/status-select";
import { DeleteButton } from "@/components/admin/delete-button";
import Link from "next/link";
import { cn } from "@/components/ui/cn";

const FILTERS = [
  { key: "upcoming", label: "Предстоящи" },
  { key: "new", label: "Нови" },
  { key: "today", label: "Днес" },
  { key: "past", label: "Минали" },
  { key: "all", label: "Всички" },
];

export default async function ReservationsAdminPage({ searchParams }: PageProps<"/admin/reservations">) {
  const user = await requireArea("reservations", "/admin/reservations");
  const sp = await searchParams;
  const filter = typeof sp.f === "string" ? sp.f : "upcoming";
  const today = sofiaToday();
  const [all, events] = await Promise.all([listReservations(), getUpcomingEvents()]);
  const eventTitle = new Map(events.map((e) => [e.id, e.title]));
  const rows = all
    .filter((r) =>
      filter === "new" ? r.status === "new" : filter === "today" ? r.date === today : filter === "past" ? r.date < today : filter === "all" ? true : r.date >= today,
    )
    .sort((a, b) => (filter === "past" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || a.time.localeCompare(b.time));

  return (
    <>
      <AdminPageHeader title="Резервации" description="Потвърди или откажи. Обади се на госта при промяна." />
      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Филтър">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/reservations?f=${f.key}`}
            aria-current={filter === f.key ? "page" : undefined}
            className={cn("rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-[0.08em]", filter === f.key ? "bg-accent text-on-accent" : "bg-surface hover:bg-surface-2")}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-muted">Няма резервации тук.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-surface">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                <th className="px-4 py-3">Дата</th>
                <th className="px-4 py-3">Час</th>
                <th className="px-4 py-3">Гости</th>
                <th className="px-4 py-3">Име</th>
                <th className="px-4 py-3">Контакт</th>
                <th className="px-4 py-3">Бележка</th>
                <th className="px-4 py-3">Статус</th>
                <th className="px-4 py-3"><span className="sr-only">Действия</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line/60 last:border-0 align-top">
                  <td className="px-4 py-3 font-bold">{formatDateLong(r.date)}</td>
                  <td className="px-4 py-3">{r.time}</td>
                  <td className="px-4 py-3">{r.guests}</td>
                  <td className="px-4 py-3 font-bold">{r.name}</td>
                  <td className="px-4 py-3">
                    <a href={`tel:${r.phone.replace(/\s/g, "")}`} className="block hover:text-accent-text">{r.phone}</a>
                    {r.email && <a href={`mailto:${r.email}`} className="block text-muted hover:text-fg">{r.email}</a>}
                  </td>
                  <td className="max-w-[220px] px-4 py-3 text-muted">
                    {r.event_id && <span className="block font-bold text-fg">🎟 {eventTitle.get(r.event_id) ?? "Събитие"}</span>}
                    {r.note ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusSelect label={`Статус на резервацията на ${r.name}`} value={r.status} options={["new", "confirmed", "cancelled"]} action={setReservationStatusAction.bind(null, r.id)} />
                  </td>
                  <td className="px-4 py-3">{canDelete(user.role) && <DeleteButton action={deleteReservationAction.bind(null, r.id)} label={`Изтрий резервацията на ${r.name}`} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
