import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth";
import { canDelete } from "@/lib/roles";
import { RESOURCES, isResourceKey } from "@/lib/admin/resources";
import { listResource } from "@/lib/admin/repo";
import { ResourceListView } from "@/components/admin/views/resource-list";

export default async function ResourceListPage({ params, searchParams }: PageProps<"/admin/[resource]">) {
  const { resource } = await params;
  if (!isResourceKey(resource)) notFound();
  const cfg = RESOURCES[resource];
  const user = await requireArea(cfg.area, `/admin/${resource}`);
  const sp = await searchParams;
  const [rows, breweryRows] = await Promise.all([
    listResource(resource),
    cfg.columns.some((c) => c.kind === "brewery") ? listResource("breweries") : Promise.resolve([]),
  ]);
  const breweries = new Map(breweryRows.map((b) => [b.id, String(b.name)]));
  return <ResourceListView resource={resource} rows={rows} breweries={breweries} removable={canDelete(user.role)} saved={Boolean(sp.saved)} />;
}
