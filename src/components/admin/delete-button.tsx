"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";

export function DeleteButton({ action, label = "Изтрий", confirmText = "Сигурен ли си? Това не може да бъде върнато." }: {
  action: () => Promise<{ ok: boolean; message?: string }>;
  label?: string;
  confirmText?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(confirmText)) return;
          start(async () => {
            const res = await action();
            setError(res.ok ? null : (res.message ?? "Грешка"));
          });
        }}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-hot hover:bg-hot/10 disabled:opacity-50"
        aria-label={label}
        title={label}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
      {error && <span className="text-xs text-hot">{error}</span>}
    </span>
  );
}
