import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth";
import { RESOURCES, isResourceKey } from "@/lib/admin/resources";
import { getResource, listResource } from "@/lib/admin/repo";
import { ResourceEditView } from "@/components/admin/views/resource-edit";

export default async function ResourceEditPage({ params }: PageProps<"/admin/[resource]/[id]">) {
  const { resource, id } = await params;
  if (!isResourceKey(resource)) notFound();
  const cfg = RESOURCES[resource];
  await requireArea(cfg.area, `/admin/${resource}/${id}`);
  const isNew = id === "new";
  const [row, breweries] = await Promise.all([
    isNew ? Promise.resolve(null) : getResource(resource, id),
    cfg.fields.some((f) => f.type === "brewery") ? listResource("breweries") : Promise.resolve([]),
  ]);
  if (!isNew && !row) notFound();
  return <ResourceEditView resource={resource} row={row} breweries={breweries} />;
}
