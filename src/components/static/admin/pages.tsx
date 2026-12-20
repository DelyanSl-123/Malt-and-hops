"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { canDelete } from "@/lib/roles";
import { RESOURCES, type ResourceKey } from "@/lib/admin/resources";
import { summarize } from "@/lib/admin/db-repo";
import { packageLabels } from "@/lib/admin/form-initial";
import { adminRepo } from "@/lib/static/admin-repo";
import { sofiaToday } from "@/lib/validation";
import { DashboardView } from "@/components/admin/views/dashboard";
import { KegRequestsView } from "@/components/admin/views/keg-requests";
import { MessagesView } from "@/components/admin/views/messages";
import { ReservationsView } from "@/components/admin/views/reservations";
import { ResourceEditView } from "@/components/admin/views/resource-edit";
import { ResourceListView } from "@/components/admin/views/resource-list";
import { UsersView } from "@/components/admin/views/users";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SettingsForm } from "@/components/admin/settings-form";
import { AdminArea, useAdminUser } from "./shell";
import { AdminLoading, useAdminData } from "./use-admin-data";

// Static demo versions of the admin pages in src/app/admin: the same views, with the data
// read in the browser (src/lib/static/admin-repo.ts).

function Dashboard() {
  const user = useAdminUser();
  const today = sofiaToday();
  const { data, error } = useAdminData(async () => {
    const r = adminRepo();
    const [reservations, kegs, messages, events] = await Promise.all([r.listReservations(), r.listKegRequests(), r.listMessages(), r.listUpcomingEvents()]);
    return { counts: summarize(reservations, kegs, messages, today), events };
  });
  if (!data) return <AdminLoading error={error} />;
  return <DashboardView name={user.full_name} today={today} counts={data.counts} events={data.events} />;
}

export function StaticDashboard() {
  return (
    <AdminArea area="dashboard">
      <Dashboard />
    </AdminArea>
  );
}

function ResourceList({ resource }: { resource: ResourceKey }) {
  const user = useAdminUser();
  const saved = useSearchParams().has("saved");
  const cfg = RESOURCES[resource];
  const { data, error } = useAdminData(async () => {
    const r = adminRepo();
    const [rows, breweries] = await Promise.all([
      r.listResource(resource),
      cfg.columns.some((c) => c.kind === "brewery") ? r.listResource("breweries") : Promise.resolve([]),
    ]);
    return { rows, breweries: new Map(breweries.map((b) => [b.id, String(b.name)])) };
  }, resource);
  if (!data) return <AdminLoading error={error} />;
  return <ResourceListView resource={resource} rows={data.rows} breweries={data.breweries} removable={canDelete(user.role)} saved={saved} />;
}

export function StaticResourceList({ resource }: { resource: ResourceKey }) {
  return (
    <AdminArea area={RESOURCES[resource].area}>
      <Suspense fallback={<AdminLoading error={null} />}>
        <ResourceList resource={resource} />
      </Suspense>
    </AdminArea>
  );
}

function ResourceEdit({ resource }: { resource: ResourceKey }) {
  const id = useSearchParams().get("id") ?? "new";
  const cfg = RESOURCES[resource];
  const { data, error } = useAdminData(async () => {
    const r = adminRepo();
    const [row, breweries] = await Promise.all([
      id === "new" ? Promise.resolve(null) : r.getResource(resource, id),
      cfg.fields.some((f) => f.type === "brewery") ? r.listResource("breweries") : Promise.resolve([]),
    ]);
    if (id !== "new" && !row) throw new Error("Записът не е намерен.");
    return { row, breweries };
  }, `${resource}:${id}`);
  if (!data) return <AdminLoading error={error} />;
  // key: a fresh form when the id changes.
  return <ResourceEditView key={id} resource={resource} row={data.row} breweries={data.breweries} />;
}

export function StaticResourceEdit({ resource }: { resource: ResourceKey }) {
  return (
    <AdminArea area={RESOURCES[resource].area}>
      <Suspense fallback={<AdminLoading error={null} />}>
        <ResourceEdit resource={resource} />
      </Suspense>
    </AdminArea>
  );
}

function Reservations() {
  const user = useAdminUser();
  const filter = useSearchParams().get("f");
  const { data, error } = useAdminData(async () => {
    const r = adminRepo();
    const [all, events] = await Promise.all([r.listReservations(), r.listUpcomingEvents()]);
    return { all, eventTitle: Object.fromEntries(events.map((e) => [e.id, e.title])) };
  });
  if (!data) return <AdminLoading error={error} />;
  return <ReservationsView filter={filter} today={sofiaToday()} all={data.all} eventTitle={data.eventTitle} removable={canDelete(user.role)} />;
}

export function StaticReservations() {
  return (
    <AdminArea area="reservations">
      <Suspense fallback={<AdminLoading error={null} />}>
        <Reservations />
      </Suspense>
    </AdminArea>
  );
}

function KegRequests() {
  const { data, error } = useAdminData(async () => {
    const r = adminRepo();
    const [rows, packages] = await Promise.all([r.listKegRequests(), r.listResource("keg-packages")]);
    return { rows, packages: packageLabels(packages) };
  });
  if (!data) return <AdminLoading error={error} />;
  return <KegRequestsView rows={data.rows} packages={data.packages} />;
}

export function StaticKegRequests() {
  return (
    <AdminArea area="kegRequests">
      <KegRequests />
    </AdminArea>
  );
}

function Messages() {
  const { data, error } = useAdminData(() => adminRepo().listMessages());
  if (!data) return <AdminLoading error={error} />;
  return <MessagesView rows={data} />;
}

export function StaticMessages() {
  return (
    <AdminArea area="messages">
      <Messages />
    </AdminArea>
  );
}

function Users() {
  const user = useAdminUser();
  const { data, error } = useAdminData(() => adminRepo().listUsers());
  if (!data) return <AdminLoading error={error} />;
  return <UsersView users={data} meId={user.id} />;
}

export function StaticUsers() {
  return (
    <AdminArea area="users">
      <Users />
    </AdminArea>
  );
}

function SettingsPage() {
  // Loaded once: reloading after a save would reset what the form shows.
  const { data, error } = useAdminData(() => adminRepo().getSettings(), "settings");
  return (
    <>
      <AdminPageHeader title="Настройки" description="Информацията за бара, която се показва в целия сайт." />
      {data ? <SettingsForm settings={data} /> : <AdminLoading error={error} />}
    </>
  );
}

export function StaticSettings() {
  return (
    <AdminArea area="settings">
      <SettingsPage />
    </AdminArea>
  );
}
