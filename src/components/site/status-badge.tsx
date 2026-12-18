import { cn } from "../ui/cn";

const LABELS: Record<string, string> = {
  new: "Нова",
  confirmed: "Потвърдена",
  cancelled: "Отказана",
  delivered: "Доставена",
  returned: "Върната",
};

const COLORS: Record<string, string> = {
  new: "bg-accent text-on-accent",
  confirmed: "bg-emerald-600 text-white",
  cancelled: "bg-hot/20 text-hot",
  delivered: "bg-sky-600 text-white",
  returned: "bg-surface-2 text-fg",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em]", COLORS[status] ?? "bg-surface-2")}>
      {LABELS[status] ?? status}
    </span>
  );
}

export const STATUS_LABELS = LABELS;
