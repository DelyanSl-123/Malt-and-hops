"use client";

import { useTransition } from "react";
import { STATUS_LABELS } from "../site/status-badge";

export function StatusSelect({ value, options, action, label }: { value: string; options: string[]; action: (status: string) => Promise<void>; label: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={label}
      defaultValue={value}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        start(() => action(next));
      }}
      className="h-9 rounded-lg border border-line bg-surface px-2 text-sm font-bold disabled:opacity-50"
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {STATUS_LABELS[o] ?? o}
        </option>
      ))}
    </select>
  );
}
