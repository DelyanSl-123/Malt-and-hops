"use client";

import type { ReactNode } from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getMyContact } from "@/lib/actions/public";
import { CheckCircle2 } from "lucide-react";
import type { FormState } from "@/lib/form-state";
import { sofiaNowTime, sofiaToday } from "@/lib/validation";

export function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-2.5 block text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
      {children}
    </label>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 text-sm font-bold text-hot" role="alert">
      {message}
    </p>
  );
}

/** Props that connect an input to its error message for screen readers. */
export function errorProps(state: FormState, name: string) {
  const message = state.errors?.[name];
  return message ? { "aria-invalid": true as const, "aria-describedby": `${name}-error` } : {};
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.status !== "error" || !state.message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-hot/15 px-5 py-4 text-sm font-bold text-hot">
      {state.message}
    </p>
  );
}

export function SuccessPanel({ title, message, action }: { title: string; message?: string; action?: ReactNode }) {
  return (
    <div role="status" className="rounded-[var(--radius-panel)] bg-surface p-8 text-center md:p-12">
      <CheckCircle2 className="mx-auto size-14 text-accent" aria-hidden />
      <p className="heading mt-5 text-2xl md:text-3xl">{title}</p>
      {message && <p className="mx-auto mt-3 max-w-md text-muted">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Hidden field that only bots fill in. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Уебсайт
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}

const noop = () => () => {};
/** Today's date in Sofia, or null during server render. */
export function useSofiaToday() {
  return useSyncExternalStore(noop, () => sofiaToday(), () => null);
}

const everyHalfMinute = (onChange: () => void) => {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
};
const nowKey = () => `${sofiaToday()} ${sofiaNowTime()}`;
/** Sofia date and HH:MM, refreshed every 30 s; null during server render. */
export function useSofiaNow(): { today: string; time: string } | null {
  const key = useSyncExternalStore(everyHalfMinute, nowKey, () => null);
  if (!key) return null;
  const [today, time] = key.split(" ");
  return { today, time };
}

/** Contact details of the signed-in visitor, used to prefill forms. */
export function useMyContact() {
  const [contact, setContact] = useState<{ name: string; phone: string; email: string } | null>(null);
  useEffect(() => {
    let alive = true;
    getMyContact()
      .then((c) => alive && setContact(c))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return contact;
}
