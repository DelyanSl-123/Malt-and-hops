import Link from "next/link";
import { RESOURCES, type ResourceKey } from "@/lib/admin/resources";
import type { Row } from "@/lib/admin/db-repo";
import { resourceFormInitial } from "@/lib/admin/form-initial";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ResourceForm } from "@/components/admin/resource-form";

/** Edit (or new, when row is null) page body for one record. */
export function ResourceEditView({ resource, row, breweries }: { resource: ResourceKey; row: Row | null; breweries: Row[] }) {
  const cfg = RESOURCES[resource];
  const { initial, title } = resourceFormInitial(cfg, row);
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
        id={row?.id ?? null}
        initial={initial}
        breweries={breweries.map((b) => ({ id: b.id, name: String(b.name) }))}
      />
    </>
  );
}
