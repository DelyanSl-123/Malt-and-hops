import { requireArea } from "@/lib/auth";
import { canDelete } from "@/lib/roles";
import { listReservations } from "@/lib/admin/repo";
import { getUpcomingEvents } from "@/lib/data";
import { sofiaToday } from "@/lib/validation";
import { ReservationsView } from "@/components/admin/views/reservations";

export default async function ReservationsAdminPage({ searchParams }: PageProps<"/admin/reservations">) {
  const user = await requireArea("reservations", "/admin/reservations");
  const sp = await searchParams;
  const [all, events] = await Promise.all([listReservations(), getUpcomingEvents()]);
  return (
    <ReservationsView
      filter={typeof sp.f === "string" ? sp.f : null}
      today={sofiaToday()}
      all={all}
      eventTitle={Object.fromEntries(events.map((e) => [e.id, e.title]))}
      removable={canDelete(user.role)}
    />
  );
}
