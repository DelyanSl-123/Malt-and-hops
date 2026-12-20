import Link from "next/link";
import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth";
import { RESOURCES, isResourceKey } from "@/lib/admin/resources";
import { getResource, listResource } from "@/lib/admin/repo";
import { isoToSofiaLocal } from "@/lib/admin/schema";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ResourceForm } from "@/components/admin/resource-form";

const DEFAULTS: Record<string, string> = {
  available: "on",
  on_tap: "on",
  published: "on",
  active: "on",
  volume_ml: "400",
  sort: "0",
  kind: "photo",
  category: "bar",
  source: "facebook",
};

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

  const initial: Record<string, string> = {};
  for (const f of cfg.fields) {
    const v = row?.[f.name];
    if (row == null) initial[f.name] = DEFAULTS[f.name] ?? "";
    else if (f.type === "boolean") initial[f.name] = v ? "on" : "";
    else if (f.type === "tags") initial[f.name] = Array.isArray(v) ? v.join(", ") : "";
    else if (f.type === "datetime") initial[f.name] = v ? isoToSofiaLocal(String(v)) : "";
    else initial[f.name] = v == null ? "" : String(v);
  }
  const title = isNew ? `Нов запис: ${cfg.singular}` : String(row?.name ?? row?.title ?? row?.author ?? row?.alt ?? cfg.singular);

  return (
    <>
      <Link href={`/admin/${resource}`} className="text-sm font-bold text-muted hover:text-fg">
        ← {cfg.title}
      </Link>
      <div className="mt-3">
        <AdminPageHeader title={title} />
      </div>
      <ResourceForm
        resource={resource}
        id={isNew ? null : id}
        initial={initial}
        breweries={breweries.map((b) => ({ id: b.id, name: String(b.name) }))}
      />
    </>
  );
}
