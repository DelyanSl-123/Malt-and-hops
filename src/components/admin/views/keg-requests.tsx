import type { KegRequest } from "@/lib/types";
import { setKegStatusAction } from "@/lib/actions/admin";
import { formatDateLong, formatDateTime } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatusSelect } from "@/components/admin/status-select";
import { StatusBadge } from "@/components/site/status-badge";
import { KEG_CLOSED_STATUSES, KEG_STAFF_OPTIONS, isKegClosed } from "@/lib/keg-status";

export function KegRequestsView({ rows, packages }: { rows: KegRequest[]; packages: Record<string, string> }) {
  return (
    <>
      <AdminPageHeader title="Заявки за кегове" description="Нова → Потвърдена → Доставена. Доставена или отказана заявка се затваря и повече не може да се променя." />
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-muted">Още няма заявки.</p>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {rows.map((k) => (
            <li key={k.id} className="rounded-2xl bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="heading text-lg">
                    {k.quantity} × {packages[k.package_id] ?? "кег"}
                  </p>
                  <p className="text-sm font-bold text-accent-text">За {formatDateLong(k.event_date)}</p>
                </div>
                {isKegClosed(k.status) ? (
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={k.status} />
                    <span className="text-xs font-bold text-muted">Затворена</span>
                  </div>
                ) : (
                  <StatusSelect
                    label={`Статус на заявката на ${k.name}`}
                    value={k.status}
                    options={KEG_STAFF_OPTIONS}
                    action={setKegStatusAction.bind(null, k.id)}
                    confirmFor={[...KEG_CLOSED_STATUSES]}
                    confirmText={"Да сменим ли статуса на „{status}“?\n\nЗаявката ще се затвори и повече няма да може да се променя."}
                  />
                )}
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
