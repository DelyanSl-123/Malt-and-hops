"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitContact } from "@/lib/actions/public";
import { initialFormState } from "@/lib/form-state";
import { Button } from "../ui/button";
import { FieldError, FormMessage, Honeypot, Label, errorProps } from "./fields";

export function ContactForm() {
  const [state, action, pending] = useActionState(submitContact, initialFormState);
  const v = state.values ?? {};
  if (state.status === "success") {
    return (
      <p role="status" className="rounded-[var(--radius-card)] bg-surface p-6 font-bold">
        ✓ {state.message}
      </p>
    );
  }
  return (
    <form action={action} noValidate className="relative space-y-5">
      <Honeypot />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="c-email">Имейл</Label>
          <input id="c-email" name="email" type="email" autoComplete="email" required defaultValue={v.email} placeholder="ti@primer.bg" className="field" {...errorProps(state, "email")} />
          <FieldError id="email-error" message={state.errors?.email} />
        </div>
        <div>
          <Label htmlFor="c-phone">Телефон (по желание)</Label>
          <input id="c-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={v.phone} placeholder="+359 88 123 4567" className="field" {...errorProps(state, "phone")} />
          <FieldError id="phone-error" message={state.errors?.phone} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="c-message">Съобщение</Label>
          <textarea id="c-message" name="message" required rows={3} defaultValue={v.message} placeholder="Здрасти! Искам да…" className="field min-h-[54px] resize-y" {...errorProps(state, "message")} />
          <FieldError id="message-error" message={state.errors?.message} />
        </div>
      </div>
      <FormMessage state={state} />
      <div className="flex flex-wrap items-center gap-5">
        <Button type="submit" arrow disabled={pending}>
          {pending ? "Изпращаме…" : "Изпрати"}
        </Button>
        <p className="max-w-sm text-xs text-muted">
          Ползваме данните ти само за да ти отговорим.{" "}
          <Link href="/privacy" className="underline">
            Поверителност
          </Link>
        </p>
      </div>
    </form>
  );
}
