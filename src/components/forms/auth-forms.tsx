"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changePassword, requestPasswordReset, signIn, signUp, updateProfile } from "@/lib/actions/auth";
import { initialFormState } from "@/lib/form-state";
import { Button } from "../ui/button";
import { FieldError, FormMessage, Label, SuccessPanel, errorProps } from "./fields";

export function LoginForm({ next, demo }: { next: string; demo: boolean }) {
  const [state, action, pending] = useActionState(signIn, initialFormState);
  const v = state.values ?? {};
  return (
    <form action={action} noValidate className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div>
        <Label htmlFor="email">Имейл</Label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} className="field" {...errorProps(state, "email")} />
        <FieldError id="email-error" message={state.errors?.email} />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <Label htmlFor="password">Парола</Label>
          {!demo && (
            <Link href="/login/forgot" className="text-xs font-bold text-accent-text hover:underline">
              Забравена парола?
            </Link>
          )}
        </div>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" {...errorProps(state, "password")} />
        <FieldError id="password-error" message={state.errors?.password} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Влизаме…" : "Вход"}
      </Button>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(signUp, initialFormState);
  const v = state.values ?? {};
  if (state.status === "success") return <SuccessPanel title="Почти готово!" message={state.message} />;
  return (
    <form action={action} noValidate className="space-y-5">
      <div>
        <Label htmlFor="full_name">Име и фамилия</Label>
        <input id="full_name" name="full_name" autoComplete="name" required defaultValue={v.full_name} className="field" {...errorProps(state, "full_name")} />
        <FieldError id="full_name-error" message={state.errors?.full_name} />
      </div>
      <div>
        <Label htmlFor="phone">Телефон</Label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" required defaultValue={v.phone} placeholder="+359 88 123 4567" className="field" {...errorProps(state, "phone")} />
        <FieldError id="phone-error" message={state.errors?.phone} />
      </div>
      <div>
        <Label htmlFor="email">Имейл</Label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} className="field" {...errorProps(state, "email")} />
        <FieldError id="email-error" message={state.errors?.email} />
      </div>
      <div>
        <Label htmlFor="password">Парола (поне 8 знака)</Label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className="field" {...errorProps(state, "password")} />
        <FieldError id="password-error" message={state.errors?.password} />
      </div>
      <div>
        <label className="flex cursor-pointer items-start gap-3 text-[15px]">
          <input type="checkbox" name="adult" defaultChecked={v.adult === "on"} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" {...errorProps(state, "adult")} />
          <span>
            Над 18 години съм и приемам{" "}
            <Link href="/privacy" className="underline">
              политиката за поверителност
            </Link>
            .
          </span>
        </label>
        <FieldError id="adult-error" message={state.errors?.adult} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Създаваме профила…" : "Създай профил"}
      </Button>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initialFormState);
  if (state.status === "success") return <SuccessPanel title="Провери пощата си" message={state.message} />;
  return (
    <form action={action} noValidate className="space-y-5">
      <div>
        <Label htmlFor="email">Имейл</Label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" {...errorProps(state, "email")} />
        <FieldError id="email-error" message={state.errors?.email} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        Изпрати линк
      </Button>
    </form>
  );
}

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [state, action, pending] = useActionState(updateProfile, initialFormState);
  const v = state.values ?? {};
  return (
    <form action={action} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="p-name">Име</Label>
          <input id="p-name" name="full_name" autoComplete="name" defaultValue={v.full_name ?? fullName} className="field" {...errorProps(state, "full_name")} />
          <FieldError id="full_name-error" message={state.errors?.full_name} />
        </div>
        <div>
          <Label htmlFor="p-phone">Телефон</Label>
          <input id="p-phone" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone ?? phone} className="field" {...errorProps(state, "phone")} />
          <FieldError id="phone-error" message={state.errors?.phone} />
        </div>
      </div>
      <FormMessage state={state} />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          Запази
        </Button>
        {state.status === "success" && <p role="status" className="text-sm font-bold text-accent-text">✓ {state.message}</p>}
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initialFormState);
  return (
    <form action={action} noValidate className="space-y-5">
      <div>
        <Label htmlFor="new-password">Нова парола</Label>
        <input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} className="field" {...errorProps(state, "password")} />
        <FieldError id="password-error" message={state.errors?.password} />
      </div>
      <FormMessage state={state} />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          Смени паролата
        </Button>
        {state.status === "success" && <p role="status" className="text-sm font-bold text-accent-text">✓ {state.message}</p>}
      </div>
    </form>
  );
}
