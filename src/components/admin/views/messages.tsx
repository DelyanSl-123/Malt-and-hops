import type { ContactMessage } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { telHref } from "@/lib/business";
import { AdminPageHeader } from "@/components/admin/page-header";
import { MessageToggle } from "@/components/admin/message-toggle";

export function MessagesView({ rows }: { rows: ContactMessage[] }) {
  return (
    <>
      <AdminPageHeader title="Съобщения" description="От формата на страница „Контакти“." />
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-muted">Няма съобщения.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((m) => (
            <li key={m.id} className={m.handled ? "rounded-2xl bg-surface/60 p-5 opacity-70" : "rounded-2xl bg-surface p-5"}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex flex-wrap gap-x-4">
                  <a href={`mailto:${m.email}`} className="font-bold hover:text-accent-text">{m.email}</a>
                  {m.phone && (
                    <a href={telHref(m.phone)} className="font-bold hover:text-accent-text">{m.phone}</a>
                  )}
                </span>
                <span className="text-xs text-muted">{formatDateTime(m.created_at)}</span>
              </div>
              <p className="mt-2 whitespace-pre-line">{m.message}</p>
              <div className="mt-3">
                <MessageToggle id={m.id} handled={m.handled} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
