"use client";

import { useTransition } from "react";
import { setMessageHandledAction } from "@/lib/actions/admin";

export function MessageToggle({ id, handled }: { id: string; handled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold">
      <input
        type="checkbox"
        defaultChecked={handled}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.checked;
          start(() => setMessageHandledAction(id, v));
        }}
        className="size-4 accent-[var(--accent)]"
      />
      Отговорено
    </label>
  );
}
