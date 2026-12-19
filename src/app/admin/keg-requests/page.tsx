import { requireArea } from "@/lib/auth";
import { listKegRequests, listResource } from "@/lib/admin/repo";
import { setKegStatusAction } from "@/lib/actions/admin";
import { formatDateLong, formatDateTime } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatusSelect } from "@/components/admin/status-select";

export default async function KegRequestsPage() {
  await requireArea("kegRequests", "/admin/keg-requests");
  const [rows, packages] = await Promise.all([listKegRequests(), listResource("keg-packages")]);
  const pkg = new Map(packages.map((p) => [p.id, `${p.name} ${p.volume_l} л`]));
  return (
    <>
      <AdminPageHeader title="Заявки за кегове" description="Нова → Потвърдена → Доставена → Върната (депозитът е върнат)." />
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-muted">Още няма заявки.</p>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {rows.map((k) => (
            <li key={k.id} className="rounded-2xl bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="heading text-lg">
                    {k.quantity} × {pkg.get(k.package_id) ?? "кег"}
                  </p>
                  <p className="text-sm font-bold text-accent-text">За {formatDateLong(k.event_date)}</p>
                </div>
                <StatusSelect label={`Статус на заявката на ${k.name}`} value={k.status} options={["new", "confirmed", "delivered", "returned", "cancelled"]} action={setKegStatusAction.bind(null, k.id)} />
              </div>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">Клиент</dt>
                <dd className="font-bold">{k.name}</dd>
                <dt className="text-muted">Телефон</dt>
                <dd>
                  <a href={`tel:${k.phone.replace(/\s/g, "")}`} className="hover:text-accent-text">{k.phone}</a>
                </dd>
                {k.email && (
                  <>
                    <dt className="text-muted">Имейл</dt>
                    <dd>{k.email}</dd>
                  </>
                )}
                <dt className="text-muted">Бира</dt>
                <dd>{k.beer_preference ?? "—"}</dd>
                <dt className="text-muted">Доставка</dt>
                <dd>{k.delivery ? k.address : "Взима от бара"}</dd>
                {k.note && (
                  <>
                    <dt className="text-muted">Бележка</dt>
                    <dd>{k.note}</dd>
                  </>
                )}
                <dt className="text-muted">Получена</dt>
                <dd className="text-muted">{formatDateTime(k.created_at)}</dd>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
