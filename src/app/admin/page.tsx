import { requireArea } from "@/lib/auth";
import { dashboardCounts } from "@/lib/admin/repo";
import { getUpcomingEvents } from "@/lib/data";
import { sofiaToday } from "@/lib/validation";
import { DashboardView } from "@/components/admin/views/dashboard";

export default async function DashboardPage() {
  const user = await requireArea("dashboard", "/admin");
  const today = sofiaToday();
  const [counts, events] = await Promise.all([dashboardCounts(today), getUpcomingEvents()]);
  return <DashboardView name={user.full_name} today={today} counts={counts} events={events} />;
}
