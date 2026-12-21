"use client";

import { useState, useTransition } from "react";
import { cancelMyKegRequest, cancelMyReservation } from "@/lib/actions/public";

/** onDone runs after a successful cancel (the static demo reloads the list; the server build revalidates). */
const KINDS = {
  reservation: { confirm: "Да откажем ли тази резервация?", run: cancelMyReservation },
  keg: {
    confirm: "Да откажем ли тази заявка за кег?\n\nОтказаната заявка се затваря и не може да се върне.",
    run: cancelMyKegRequest,
  },
} as const;

export function CancelReservationButton({
  id,
  onDone,
  kind = "reservation",
}: {
  id: string;
  onDone?: () => void;
  kind?: keyof typeof KINDS;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(KINDS[kind].confirm)) return;
          start(async () => {
            const res = await KINDS[kind].run(id);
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
