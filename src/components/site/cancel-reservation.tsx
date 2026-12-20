"use client";

import { useState, useTransition } from "react";
import { cancelMyReservation } from "@/lib/actions/public";

/** onDone runs after a successful cancel (the static demo reloads the list; the server build revalidates). */
export function CancelReservationButton({ id, onDone }: { id: string; onDone?: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm("Да откажем ли тази резервация?")) return;
          start(async () => {
            const res = await cancelMyReservation(id);
            setError(res.ok ? null : (res.message ?? "Грешка"));
            if (res.ok) onDone?.();
          });
        }}
        className="text-sm font-bold text-hot underline underline-offset-4 disabled:opacity-50"
      >
        {pending ? "Отказваме…" : "Откажи"}
      </button>
      {error && <span className="text-sm text-hot">{error}</span>}
    </span>
  );
}
