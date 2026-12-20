import Link from "next/link";
import { Download, ShieldCheck } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { AUDIT_PAGE_SIZE, actorNames, cleanFilters, listAudit, type AuditRow } from "@/lib/admin/audit";
import { verifyAuditAction } from "@/lib/actions/audit";
import { TABLE_LABELS, actionLabel, type AuditValue } from "@/lib/security/audit-format";
import { AdminPageHeader, Notice } from "@/components/admin/page-header";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

export const metadata = { title: "Журнал на действията" };

const ACTION_GROUPS = [
  { value: "", label: "Всички" },
  { value: "auth.", label: "Вход и профили" },
  { value: "auth.login", label: "Вход: парола" },
  { value: "auth.2fa", label: "Двуфакторен вход" },
  { value: "auth.session", label: "Сесии" },
  { value: "auth.password", label: "Пароли" },
  { value: "data.", label: "Промени на данни" },
  { value: "security.", label: "Сигурност (блокирани, износ)" },
  { value: "system.", label: "Система" },
];
const RESULTS = [
  { value: "", label: "Всички" },
  { value: "success", label: "Успешно" },
  { value: "failure", label: "Неуспешно" },
  { value: "blocked", label: "Спряно" },
];
const RESULT_STYLE: Record<AuditRow["result"], string> = {
  success: "bg-emerald-600/15 text-emerald-500",
  failure: "bg-hot/15 text-hot",
  blocked: "bg-amber-500/15 text-amber-500",
};
const RESULT_LABEL: Record<AuditRow["result"], string> = { success: "успешно", failure: "неуспешно", blocked: "спряно" };

function fmt(at: string) {
  return new Date(at).toLocaleString("bg-BG", { timeZone: "Europe/Sofia", dateStyle: "short", timeStyle: "medium" });
}

function show(v: AuditValue): string {
  if (v === null) return "—";
  if (typeof v === "object") return `${show(v.from)} → ${show(v.to)}`;
  return String(v);
}

function Changes({ data }: { data: Record<string, AuditValue> }) {
  const entries = Object.entries(data ?? {});
  if (entries.length === 0) return <p className="text-muted">Няма записани данни.</p>;
  return (
    <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(120px,auto)_1fr]">
      {entries.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-mono text-xs text-muted">{k}</dt>
          <dd className="break-all">
            {v && typeof v === "object" ? (
              <>
                <span className="text-hot line-through decoration-1">{show(v.from)}</span> → <span className="font-bold text-emerald-500">{show(v.to)}</span>
              </>
            ) : (
              show(v)
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireArea("audit", "/admin/audit");
  const sp = await searchParams;
  const filters = cleanFilters(sp);
  const page = Math.max(0, Number.parseInt(typeof sp.page === "string" ? sp.page : "0", 10) || 0);
  const [{ rows, total }, names] = await Promise.all([listAudit(filters, page), actorNames()]);
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const query = (extra: Record<string, string | number>) => {
    const q = new URLSearchParams(Object.entries({ ...filters, ...extra }).filter(([, v]) => v !== "" && v !== undefined).map(([k, v]) => [k, String(v)]));
    return q.toString() ? `?${q}` : "";
  };
  const verified = typeof sp.verified === "string" ? sp.verified : null;
  const field = "field h-11 py-0 text-sm";

  return (
    <>
      <AdminPageHeader
        title="Журнал на действията"
        description="Всяка стъпка при вход и всяка промяна на данни: кой, кога, откъде и какво точно се промени. Записите не могат да се редактират или трият."
        action={
          <div className="flex flex-wrap gap-2">
            <form action={verifyAuditAction}>
              <button type="submit" className={buttonClass("outline", "sm")}>
                <ShieldCheck className="size-4" aria-hidden /> Провери журнала
              </button>
            </form>
            <a href={`/admin/audit/export${query({})}`} className={buttonClass("primary", "sm")}>
              <Download className="size-4" aria-hidden /> CSV
            </a>
          </div>
        }
      />
      {verified === "ok" && <Notice tone="success">Журналът е цял: всички записи съвпадат с веригата от хешове.</Notice>}
      {verified && verified !== "ok" && (
        <p role="alert" className="mb-5 rounded-xl bg-hot/15 px-4 py-3 text-sm font-bold text-hot">
          Записът № {verified} не съвпада с веригата: журналът е променян след записа. Провери достъпа до базата.
        </p>
      )}

      <form method="get" className="mb-5 grid gap-3 rounded-2xl bg-surface p-4 sm:grid-cols-2 lg:grid-cols-6" aria-label="Филтри">
        <label className="text-xs font-bold text-muted">
          От
          <input type="date" name="from" defaultValue={filters.from} className={cn(field, "mt-1")} />
        </label>
        <label className="text-xs font-bold text-muted">
          До
          <input type="date" name="to" defaultValue={filters.to} className={cn(field, "mt-1")} />
        </label>
        <label className="text-xs font-bold text-muted">
          Потребител
          <select name="actor" defaultValue={filters.actor ?? ""} className={cn(field, "mt-1")}>
            <option value="">Всички</option>
            {[...names].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold text-muted">
          Действие
          <select name="action" defaultValue={filters.action ?? ""} className={cn(field, "mt-1")}>
            {ACTION_GROUPS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold text-muted">
          Обект
          <select name="target" defaultValue={filters.target ?? ""} className={cn(field, "mt-1")}>
            <option value="">Всички</option>
            {Object.entries(TABLE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold text-muted">
          Резултат
          <select name="result" defaultValue={filters.result ?? ""} className={cn(field, "mt-1")}>
            {RESULTS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-3 sm:col-span-2 lg:col-span-6">
          <button type="submit" className={buttonClass("primary", "sm")}>
            Филтрирай
          </button>
          <Link href="/admin/audit" className={buttonClass("ghost", "sm")}>
            Изчисти
          </Link>
          <p className="ml-auto self-center text-sm text-muted">{total} записа</p>
        </div>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-muted">Няма записи с тези филтри.</p>
      ) : (
        <ul className="divide-y divide-line/60 rounded-2xl bg-surface text-sm">
          {rows.map((r) => (
            <li key={r.id}>
              <details className="group">
                <summary className="grid cursor-pointer list-none gap-1 px-4 py-3 hover:bg-surface-2 md:grid-cols-[150px_1fr_1fr_auto] md:items-center md:gap-4">
                  <time dateTime={r.at} className="text-muted">
                    {fmt(r.at)}
                  </time>
                  <span className="font-bold">
                    {actionLabel(r.action)}
                    {r.target_id && <span className="font-normal text-muted"> · {r.target_type === "settings" ? "" : `#${r.target_id.slice(0, 8)}`}</span>}
                  </span>
                  <span className="truncate text-muted">{r.actor_id ? (names.get(r.actor_id) ?? r.actor_id.slice(0, 8)) : r.actor_type === "system" ? "Система" : "Гост"}</span>
                  <span className={cn("w-fit rounded-full px-2.5 py-0.5 text-xs font-bold", RESULT_STYLE[r.result])}>{RESULT_LABEL[r.result]}</span>
                </summary>
                <div className="space-y-3 border-t border-line/60 bg-bg/40 px-4 py-4">
                  <Changes data={r.data} />
                  <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                    <span>№ {r.id}</span>
                    <span className="font-mono">{r.action}</span>
                    {r.reason && <span>причина: {r.reason}</span>}
                    {r.ip && <span>IP: {r.ip}</span>}
                    {r.session_ref && <span>сесия: {r.session_ref}</span>}
                    {r.request_id && <span>заявка: {r.request_id}</span>}
                    {r.user_agent && <span className="basis-full truncate">браузър: {r.user_agent}</span>}
                  </p>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="mt-5 flex items-center justify-between text-sm" aria-label="Страници">
          {page > 0 ? (
            <Link href={`/admin/audit${query({ page: page - 1 })}`} className={buttonClass("outline", "sm")}>
              ← По-нови
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Страница {page + 1} от {pages}
          </span>
          {page + 1 < pages ? (
            <Link href={`/admin/audit${query({ page: page + 1 })}`} className={buttonClass("outline", "sm")}>
              По-стари →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
