import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { canDelete } from "@/lib/roles";
import { RESOURCES, isResourceKey, type Column } from "@/lib/admin/resources";
import { listResource } from "@/lib/admin/repo";
import { deleteResourceAction } from "@/lib/actions/admin";
import { formatDateLong, formatDateTime, formatPrice } from "@/lib/format";
import { AdminPageHeader, Notice } from "@/components/admin/page-header";
import { DeleteButton } from "@/components/admin/delete-button";
import { buttonClass } from "@/components/ui/button";

function Cell({ col, row, breweries }: { col: Column; row: Record<string, unknown>; breweries: Map<string, string> }) {
  const v = row[col.name];
  switch (col.kind) {
    case "image": {
      const src = String(row.poster_url ?? v ?? "");
      const video = /\.(mp4|webm)(\?|$)/i.test(src);
      return src && !video ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-12 rounded-lg object-cover" />
      ) : (
        <span className="grid size-12 place-items-center rounded-lg bg-surface-2 text-[10px] text-muted">{video ? "видео" : "—"}</span>
      );
    }
    case "bool":
      return <span className={v ? "font-bold text-emerald-500" : "text-muted"}>{v ? "Да" : "Не"}</span>;
    case "price":
      return <>{formatPrice(Number(v))}</>;
    case "datetime":
      return <>{v ? formatDateTime(String(v)) : "—"}</>;
    case "date":
      return <>{v ? formatDateLong(String(v)) : "—"}</>;
    case "brewery":
      return <>{breweries.get(String(v)) ?? "—"}</>;
    case "text":
      return <span className="line-clamp-2 max-w-md whitespace-pre-line">{v == null || v === "" ? "—" : String(v)}</span>;
    default:
      return <>{v == null || v === "" ? "—" : String(v)}</>;
  }
}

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
  const removable = canDelete(user.role);
  const titleCol = cfg.columns.find((c) => !c.kind)?.name ?? "id";

  return (
    <>
      <AdminPageHeader
        title={cfg.title}
        description={`${rows.length} записа`}
        action={
          <Link href={`/admin/${resource}/new`} className={buttonClass("primary", "md")}>
            <Plus className="size-4" aria-hidden /> Добави
          </Link>
        }
      />
      {sp.saved && <Notice tone="success">✓ Запазено. Сайтът вече показва промяната.</Notice>}
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-muted">Още няма записи.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-surface">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {cfg.columns.map((c) => (
                  <th key={c.name} scope="col" className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                    {c.label}
                  </th>
                ))}
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Действия</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line/60 last:border-0 hover:bg-surface-2/50">
                  {cfg.columns.map((c) => (
                    <td key={c.name} className={c.name === titleCol ? "px-4 py-2.5 font-bold" : "px-4 py-2.5"}>
                      {c.name === titleCol ? (
                        <Link href={`/admin/${resource}/${row.id}`} className="hover:text-accent-text hover:underline">
                          <Cell col={c} row={row} breweries={breweries} />
                        </Link>
                      ) : (
                        <Cell col={c} row={row} breweries={breweries} />
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/admin/${resource}/${row.id}`} className="rounded-lg p-2 hover:bg-surface-2" aria-label={`Редактирай ${String(row[titleCol] ?? "")}`}>
                        <Pencil className="size-4" aria-hidden />
                      </Link>
                      {removable && <DeleteButton action={deleteResourceAction.bind(null, resource, row.id)} label={`Изтрий ${String(row[titleCol] ?? "")}`} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
