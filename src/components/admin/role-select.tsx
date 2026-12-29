"use client";

import { useId, useRef, useState, useTransition } from "react";
import { setUserRoleAction } from "@/lib/actions/admin";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { buttonClass } from "@/components/ui/button";

/** What the person gets with the new role, shown before the admin confirms. */
const ROLE_EFFECT: Record<Role, string> = {
  admin: "Ще има пълен достъп до админ панела, включително да трие записи и да сменя ролите на другите.",
  staff: "Ще работи с резервации, кегове, съобщения, бири, събития, галерия и отзиви, но няма да може да трие и да вижда потребителите и настройките.",
  client: "Няма да има достъп до админ панела. Ще вижда само своите резервации и заявки.",
};

export function RoleSelect({ id, role, disabled, name }: { id: string; role: Role; disabled?: boolean; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState(role);
  const [next, setNext] = useState(role);
  const dialog = useRef<HTMLDialogElement>(null);
  const uid = useId();

  const save = () => {
    dialog.current?.close();
    const prev = value;
    setValue(next);
    start(async () => {
      const res = await setUserRoleAction(id, next);
      if (!res.ok) {
        setValue(prev);
        setError(res.message ?? "Грешка");
      } else setError(null);
    });
  };

  return (
    <>
      <span className="inline-flex items-center gap-2">
        <select
          aria-label={`Роля на ${name}`}
          value={value}
          disabled={pending || disabled}
          onChange={(e) => {
            // The select keeps the current role until the change is confirmed.
            setNext(e.target.value as Role);
            dialog.current?.showModal();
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
      <dialog
        ref={dialog}
        aria-labelledby={`${uid}-title`}
        aria-describedby={`${uid}-text`}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[var(--radius-card)] bg-surface p-6 text-left text-base text-fg shadow-2xl backdrop:bg-black/60"
      >
        <h2 id={`${uid}-title`} className="heading text-xl">
          Смяна на роля
        </h2>
        <div id={`${uid}-text`} className="mt-3 space-y-2">
          <p className="break-words">
            <strong>{name}</strong>: от <strong>{ROLE_LABELS[value]}</strong> на <strong>{ROLE_LABELS[next]}</strong>.
          </p>
          <p className="text-sm text-muted">{ROLE_EFFECT[next]}</p>
        </div>
        {/* "Отказ" comes first so it gets the focus when the dialog opens. */}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => dialog.current?.close()} className={buttonClass("outline", "md")}>
            Отказ
          </button>
          <button type="button" onClick={save} className={buttonClass("primary", "md")}>
            Смени ролята
          </button>
        </div>
      </dialog>
    </>
  );
}
