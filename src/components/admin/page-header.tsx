import type { ReactNode } from "react";

export function AdminPageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-black uppercase">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "success" }) {
  return (
    <p role="status" className={tone === "success" ? "mb-5 rounded-xl bg-emerald-600/15 px-4 py-3 text-sm font-bold text-emerald-500" : "mb-5 rounded-xl bg-surface-2 px-4 py-3 text-sm"}>
      {children}
    </p>
  );
}
