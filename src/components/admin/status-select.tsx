"use client";

import { useState, useTransition } from "react";
import { STATUS_LABELS } from "../site/status-badge";

export function StatusSelect({
  value,
  options,
  action,
  label,
  confirmFor = [],
  confirmText = "Сигурен ли си?",
}: {
  value: string;
  options: string[];
  action: (status: string) => Promise<void>;
  label: string;
  /** Picking one of these asks first (e.g. statuses that close a request for good). */
  confirmFor?: string[];
  /** The question; {status} becomes the picked status's label. */
  confirmText?: string;
}) {
  const [pending, start] = useTransition();
  const [current, setCurrent] = useState(value);
  return (
    <select
      aria-label={label}
      value={current}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        if (confirmFor.includes(next) && !confirm(confirmText.replace("{status}", STATUS_LABELS[next] ?? next))) return;
        setCurrent(next);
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
