"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { changePassword, requestPasswordReset, signIn, signUp, updateProfile } from "@/lib/actions/auth";
import { NAME_MAX, REGISTER_FIELDS, newPasswordSchema, registerSchema } from "@/lib/auth-schemas";
import { initialFormState } from "@/lib/form-state";
import { Button } from "../ui/button";
import { FieldError, FormMessage, Honeypot, Label, SuccessPanel, errorProps } from "./fields";
import { PasswordField } from "./password-field";
import { Turnstile } from "./turnstile";
import { useLiveValidation } from "./use-live-validation";

const NEW_PASSWORD_FIELDS = ["password", "password_confirm"] as const;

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

/** aria props that tie an input to its error message. */
function invalid(name: string, message?: string) {
  return message ? { "aria-invalid": true as const, "aria-describedby": `${name}-error` } : {};
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(signUp, initialFormState);
  const live = useLiveValidation(registerSchema, REGISTER_FIELDS, state);
  const [who, setWho] = useState<{ email?: string; name?: string }>({});
  const v = state.values ?? {};
  if (state.status === "success") return <SuccessPanel title="Почти готово!" message={state.message} />;
  const err = live.error;
  return (
    <form
      action={action}
      {...live.formProps}
      onInput={(e) => {
        const f = new FormData(e.currentTarget);
        setWho({ email: String(f.get("email") ?? ""), name: String(f.get("full_name") ?? "") });
      }}
      className="relative space-y-5"
    >
      <Honeypot />
      <div>
        <Label htmlFor="full_name">Име и фамилия</Label>
        <input id="full_name" name="full_name" autoComplete="name" required maxLength={NAME_MAX} defaultValue={v.full_name} className="field" {...invalid("full_name", err("full_name"))} />
        <FieldError id="full_name-error" message={err("full_name")} />
      </div>
      <div>
        <Label htmlFor="phone">Телефон</Label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} defaultValue={v.phone} placeholder="0888 123 456" className="field" {...invalid("phone", err("phone"))} />
        <FieldError id="phone-error" message={err("phone")} />
      </div>
      <div>
        <Label htmlFor="email">Имейл</Label>
        <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} spellCheck={false} autoCapitalize="off" defaultValue={v.email} className="field" {...invalid("email", err("email"))} />
        <FieldError id="email-error" message={err("email")} />
      </div>
      <PasswordField id="password" name="password" label="Парола" autoComplete="new-password" error={err("password")} hints={who} />
      <PasswordField id="password_confirm" name="password_confirm" label="Повтори паролата" autoComplete="new-password" error={err("password_confirm")} />
      <div>
        <label className="flex cursor-pointer items-start gap-3 text-[15px]">
          <input type="checkbox" name="adult" required defaultChecked={v.adult === "on"} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" {...invalid("adult", err("adult"))} />
          <span>
            Над 18 години съм, приемам{" "}
            <Link href="/terms" className="underline">
              Общите условия
            </Link>{" "}
            и прочетох{" "}
            <Link href="/privacy" className="underline">
              Политиката за поверителност
            </Link>
            .
          </span>
        </label>
        <FieldError id="adult-error" message={err("adult")} />
      </div>
      <Turnstile action="register" resetKey={state} />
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

export function PasswordForm({ email, name, askCurrent = true }: { email?: string; name?: string; askCurrent?: boolean } = {}) {
  const [state, action, pending] = useActionState(changePassword, initialFormState);
  const schema = useMemo(() => newPasswordSchema({ email, name }), [email, name]);
  const live = useLiveValidation(schema, NEW_PASSWORD_FIELDS, state);
  return (
    <form action={action} {...live.formProps} className="space-y-5">
      {askCurrent && (
        <PasswordField id="current-password" name="current_password" label="Текуща парола" autoComplete="current-password" error={state.status === "error" ? state.errors?.current_password : undefined} />
      )}
      <PasswordField id="new-password" name="password" label="Нова парола" autoComplete="new-password" error={live.error("password")} hints={{ email, name }} />
      <PasswordField id="new-password-confirm" name="password_confirm" label="Повтори паролата" autoComplete="new-password" error={live.error("password_confirm")} />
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
