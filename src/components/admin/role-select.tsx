"use client";

import { useState, useTransition } from "react";
import { setUserRoleAction } from "@/lib/actions/admin";
import { ROLE_LABELS, type Role } from "@/lib/roles";

export function RoleSelect({ id, role, disabled, name }: { id: string; role: Role; disabled?: boolean; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState(role);
  return (
    <span className="inline-flex items-center gap-2">
      <select
        aria-label={`Роля на ${name}`}
        value={value}
        disabled={pending || disabled}
        onChange={(e) => {
          const next = e.target.value as Role;
          const prev = value;
          setValue(next);
          start(async () => {
            const res = await setUserRoleAction(id, next);
            if (!res.ok) {
              setValue(prev);
              setError(res.message ?? "Грешка");
            } else setError(null);
          });
        }}
        className="h-9 rounded-lg border border-line bg-surface px-2 text-sm font-bold disabled:opacity-60"
      >
        {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-hot">{error}</span>}
    </span>
  );
}
